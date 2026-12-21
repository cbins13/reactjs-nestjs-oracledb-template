import { Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { realpath, stat } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import type { Lob } from "oracledb";
import { TransactionService } from "../database/transaction.service";
import { readQueueClock, TIMESTAMP_FORMAT, TODAY } from "./queue-storage";

const IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
]);
const ALLOWED_IMAGES =
  "'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'";
const HERO_HEADER =
  "SELECT PLAYLIST_ID FROM CQ_HERO_PLS WHERE IS_ACTIVE = 1 ORDER BY UPDATED_AT DESC, PLAYLIST_ID DESC FETCH FIRST 1 ROW ONLY";
const VIDEO_HEADER =
  "SELECT PLAYLIST_ID FROM CLINIC_QUEUE_VIDEO_PLS WHERE IS_ACTIVE = 1";

type Playlist = { id: number; name: string };
type Video = {
  videoId: number;
  itemId: number;
  name: string;
  fileName: string;
};

@Injectable()
export class QueueViewingService {
  constructor(
    private readonly tx: TransactionService,
    private readonly config: ConfigService,
  ) {}

  tickets() {
    return this.tx.run(async (manager) => {
      const { day } = await readQueueClock(manager);
      const tickets = await manager.query(
        `SELECT ID AS "id", TICKET AS "ticket", USER_TYPE AS "userType", QUEUE_TYPE AS "queueType",
           TO_CHAR(DATETIME, '${TIMESTAMP_FORMAT}') AS "datetime", STATUS AS "status", PRIORITY AS "priority",
           CASE WHEN STATUS = 'SERVING' THEN DOCTOR_NAME END AS "doctorName",
           CASE WHEN STATUS = 'SERVING' THEN DOCTOR_TYPE END AS "doctorType"
         FROM CLINIC_QUEUE_TICKETS WHERE ${TODAY} AND NVL(STATUS, 'WAITING') IN ('WAITING', 'SERVING')`,
        [day, day],
      );
      return { tickets };
    });
  }

  images() {
    return this.tx.run(async (manager) => {
      const [playlist]: Playlist[] = await manager.query(
        `SELECT PLAYLIST_ID AS "id", PLAYLIST_NAME AS "name" FROM CQ_HERO_PLS WHERE PLAYLIST_ID = (${HERO_HEADER})`,
      );
      if (!playlist) return { playlist: null, items: [] };
      const items = await manager.query(
        `SELECT p.ITEM_ID AS "itemId", i.IMAGE_ID AS "imageId", i.IMAGE_NAME AS "name",
                TO_CHAR(i.UPLOAD_TIME, '${TIMESTAMP_FORMAT}') AS "revision"
         FROM CQ_HERO_PL_ITEMS p JOIN CLINICQUEUE_HERO_IMAGES i ON i.IMAGE_ID = p.IMAGE_ID
         WHERE p.PLAYLIST_ID = :1 AND p.IS_ACTIVE = 1 AND i.MIME_TYPE IN (${ALLOWED_IMAGES})
         ORDER BY p.DISPLAY_ORDER, p.ITEM_ID`,
        [playlist.id],
      );
      return { playlist, items };
    });
  }

  image(id: number, published = true) {
    return this.tx.run(async (manager) => {
      const [image]: { MIME_TYPE: string; IMAGE_BLOB: Lob | Buffer }[] =
        await manager.query(
          `SELECT MIME_TYPE, IMAGE_BLOB FROM CLINICQUEUE_HERO_IMAGES WHERE IMAGE_ID = :1 ${
            published
              ? `AND EXISTS (
           SELECT 1 FROM CQ_HERO_PL_ITEMS p
           WHERE p.IMAGE_ID = CLINICQUEUE_HERO_IMAGES.IMAGE_ID AND p.IS_ACTIVE = 1
             AND p.PLAYLIST_ID = (${HERO_HEADER})
         )`
              : ""
          }`,
          [id],
        );
      if (!image || !IMAGE_TYPES.has(image.MIME_TYPE))
        throw new NotFoundException("Image not available.");
      const data = Buffer.isBuffer(image.IMAGE_BLOB)
        ? image.IMAGE_BLOB
        : await image.IMAGE_BLOB.getData();
      if (!Buffer.isBuffer(data) || !data.length)
        throw new NotFoundException("Image not available.");
      return { mime: image.MIME_TYPE, data };
    });
  }

  announcements() {
    return this.tx.run(async (manager) => ({
      items: await manager.query(
        `SELECT ITEM_ID AS "itemId", TEXT AS "text", DISPLAY_ORDER AS "displayOrder",
                 TO_CHAR(UPDATED_AT, '${TIMESTAMP_FORMAT}') AS "updatedAt"
         FROM CLINICQUEUE_MARQUEE_ITEMS WHERE IS_ACTIVE = 1 ORDER BY DISPLAY_ORDER, ITEM_ID`,
      ),
    }));
  }

  displayConfig() {
    return this.tx.run(async (manager) => {
      const [row]: {
        SELECTED: string;
        IS_VIDEO_MUTED: number;
        IS_QUEUE_SOUND_ENABLED: number;
      }[] = await manager.query(
        `SELECT SELECTED, IS_VIDEO_MUTED, IS_QUEUE_SOUND_ENABLED
          FROM CLINIC_QUEUE_DISPLAY WHERE ID = 1`,
      );
      return {
        selected: row?.SELECTED === "VIDEO" ? "VIDEO" : "IMAGE",
        isVideoMuted: row?.IS_VIDEO_MUTED === 1,
        queueSoundEnabled: row?.IS_QUEUE_SOUND_ENABLED === 1,
      };
    });
  }

  async videos() {
    const { playlist, entries } = await this.tx.run(async (manager) => {
      const [playlist]: Playlist[] = await manager.query(
        'SELECT PLAYLIST_ID AS "id", PLAYLIST_NAME AS "name" FROM CLINIC_QUEUE_VIDEO_PLS WHERE IS_ACTIVE = 1',
      );
      if (!playlist) return { playlist: null, entries: [] };
      const entries: Video[] = await manager.query(
        `SELECT v.VIDEO_ID AS "videoId", p.ITEM_ID AS "itemId", v.VIDEO_NAME AS "name", v.FILE_NAME AS "fileName"
         FROM CQ_VIDEO_PLS_ITEMS p JOIN CLINIC_QUEUE_VIDEOS v ON v.VIDEO_ID = p.VIDEO_ID
         WHERE p.PLAYLIST_ID = :1 AND p.IS_ACTIVE = 1 AND v.IS_ACTIVE = 1
         ORDER BY p.DISPLAY_ORDER, p.ITEM_ID`,
        [playlist.id],
      );
      return { playlist, entries };
    });
    const items = [];
    for (const { videoId, itemId, name, fileName } of entries) {
      if (await this.localVideo(fileName))
        items.push({ itemId, videoId, name });
    }
    return { playlist, items };
  }

  async video(id: number) {
    const [entry]: { FILE_NAME: string }[] = await this.tx.run((manager) =>
      manager.query(
        `SELECT v.FILE_NAME FROM CLINIC_QUEUE_VIDEOS v WHERE v.VIDEO_ID = :1 AND v.IS_ACTIVE = 1 AND EXISTS (
         SELECT 1 FROM CQ_VIDEO_PLS_ITEMS p
         WHERE p.VIDEO_ID = v.VIDEO_ID AND p.IS_ACTIVE = 1 AND p.PLAYLIST_ID = (${VIDEO_HEADER})
       )`,
        [id],
      ),
    );
    const asset = entry && (await this.localVideo(entry.FILE_NAME));
    if (!asset) throw new NotFoundException("Video not available.");
    return asset;
  }

  async localVideo(fileName: string) {
    const directory = this.config.get<string>("HSU_VIDEO_DIR")?.trim();
    if (
      !directory ||
      !/^[^./\\:\x00-\x1f][^/\\:\x00-\x1f]*\.(mp4|webm)$/i.test(fileName)
    )
      return null;
    try {
      const root = await realpath(directory);
      const expected = join(root, fileName);
      const path = await realpath(expected);
      // Only direct files in the configured directory are eligible, even when a link points elsewhere.
      if (path !== expected) return null;
      const file = await stat(path);
      if (!file.isFile() || file.size === 0 || file.size > 500 * 1024 * 1024)
        return null;
      return {
        root,
        filename: basename(path),
        size: file.size,
        mime:
          extname(path).toLowerCase() === ".mp4" ? "video/mp4" : "video/webm",
      };
    } catch {
      return null;
    }
  }
}
