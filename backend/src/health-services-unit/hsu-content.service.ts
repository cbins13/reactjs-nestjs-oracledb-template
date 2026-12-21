import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import { open, readdir } from "node:fs/promises";
import { join } from "node:path";
import { BIND_OUT, BLOB, NUMBER } from "oracledb";
import { EntityManager } from "typeorm";
import { TransactionService } from "../database/transaction.service";
import { QueueViewingService } from "./queue-viewing.service";
import { TIMESTAMP_FORMAT } from "./queue-storage";

type Input = Record<string, unknown>;
type Kind = "image" | "video";
const PLAYLISTS = {
  image: { header: "CQ_HERO_PLS", items: "CQ_HERO_PL_ITEMS" },
  video: { header: "CLINIC_QUEUE_VIDEO_PLS", items: "CQ_VIDEO_PLS_ITEMS" },
} as const;
const VIDEO_BUDGET = 2 * 1024 ** 3;
export const IMAGE_UPLOAD_MAX = 10 * 1024 ** 2;

function text(value: unknown, maximum: number) {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean || Buffer.byteLength(clean) > maximum)
    throw new BadRequestException(`Enter text within ${maximum} bytes.`);
  return clean;
}

function id(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw new BadRequestException("Enter a positive whole number.");
  }
  return value;
}

function flag(value: unknown) {
  if (typeof value !== "boolean")
    throw new BadRequestException("Choose an activity state.");
  return value ? 1 : 0;
}

function kindOf(value: unknown): Kind {
  if (value !== "image" && value !== "video")
    throw new BadRequestException("Unknown playlist type.");
  return value;
}

function ascii(buffer: Buffer, length: number, offset = 0) {
  return buffer.toString("ascii", offset, offset + length);
}

function rasterMime(buffer: Buffer) {
  if (
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return "image/png";
  if (buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255])))
    return "image/jpeg";
  if (["GIF87a", "GIF89a"].includes(ascii(buffer, 6))) return "image/gif";
  if (ascii(buffer, 4) === "RIFF" && ascii(buffer, 4, 8) === "WEBP")
    return "image/webp";
  if (
    ascii(buffer, 4, 4) === "ftyp" &&
    ["avif", "avis"].includes(ascii(buffer, 4, 8))
  )
    return "image/avif";
  throw new BadRequestException(
    "Upload a PNG, JPEG, WebP, GIF, or AVIF image.",
  );
}

@Injectable()
export class HsuContentService {
  constructor(
    private readonly tx: TransactionService,
    private readonly viewing: QueueViewingService,
    private readonly config: ConfigService,
  ) {}

  async snapshot() {
    const snapshot = await this.tx.run(async (manager) => {
      const [display] = await manager.query(
        `SELECT SELECTED AS "selected", IS_VIDEO_MUTED AS "muted",
          IS_QUEUE_SOUND_ENABLED AS "queueSoundEnabled" FROM CLINIC_QUEUE_DISPLAY WHERE ID = 1`,
      );
      return {
        display: display ?? {
          selected: "IMAGE",
          muted: 0,
          queueSoundEnabled: 0,
        },
        announcements:
          await manager.query(`SELECT ITEM_ID AS "id", TEXT AS "text", DISPLAY_ORDER AS "order", IS_ACTIVE AS "active",
          TO_CHAR(UPDATED_AT, '${TIMESTAMP_FORMAT}') AS "updated" FROM CLINICQUEUE_MARQUEE_ITEMS ORDER BY DISPLAY_ORDER, ITEM_ID`),
        images:
          await manager.query(`SELECT IMAGE_ID AS "id", IMAGE_NAME AS "name",
          TO_CHAR(UPLOAD_TIME, '${TIMESTAMP_FORMAT}') AS "created" FROM CLINICQUEUE_HERO_IMAGES ORDER BY IMAGE_NAME, IMAGE_ID`),
        videos:
          await manager.query(`SELECT VIDEO_ID AS "id", VIDEO_NAME AS "name", FILE_NAME AS "fileName",
          MIME_TYPE AS "mime", FILE_SIZE AS "size", IS_ACTIVE AS "active",
          TO_CHAR(CREATED_AT, '${TIMESTAMP_FORMAT}') AS "created" FROM CLINIC_QUEUE_VIDEOS ORDER BY VIDEO_NAME, VIDEO_ID`),
        imagePlaylists: await this.playlists(manager, "image"),
        videoPlaylists: await this.playlists(manager, "video"),
        imageItems: await this.items(manager, "image"),
        videoItems: await this.items(manager, "video"),
      };
    });
    const registered = new Set<string>(
      snapshot.videos.map(({ fileName }: { fileName: string }) =>
        fileName.toLowerCase(),
      ),
    );
    const candidates: string[] = [];
    const directory = this.config.get<string>("HSU_VIDEO_DIR")?.trim();
    if (directory) {
      const files = await readdir(directory, { withFileTypes: true }).catch(
        () => [],
      );
      for (const file of files) {
        if (
          file.isFile() &&
          !registered.has(file.name.toLowerCase()) &&
          (await this.viewing.localVideo(file.name))
        ) {
          candidates.push(file.name);
        }
      }
    }
    const playable = await this.viewing.videos();
    return {
      ...snapshot,
      candidates: candidates.sort(),
      hasPlayableVideo: playable.items.length > 0,
    };
  }

  uploadImage(file?: { buffer: Buffer; originalname: string }, name?: unknown) {
    if (!file?.buffer.length || file.buffer.length > IMAGE_UPLOAD_MAX)
      throw new BadRequestException("Choose an image up to 10 MiB.");
    const mime = rasterMime(file.buffer);
    const imageName = text(name || file.originalname, 255);
    return this.mutate(async (manager) => {
      const [[imageId]]: number[][] = await manager.query(
        "INSERT INTO CLINICQUEUE_HERO_IMAGES (IMAGE_NAME, MIME_TYPE, IMAGE_BLOB) VALUES (:1, :2, :3) RETURNING IMAGE_ID INTO :4",
        [
          imageName,
          mime,
          { type: BLOB, val: file.buffer },
          { type: NUMBER, dir: BIND_OUT },
        ],
      );
      return { imageId };
    });
  }

  command(input: unknown) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new BadRequestException("Invalid content action.");
    const body = input as Input;
    return this.mutate(async (manager) => {
      switch (body.action) {
        case "display.save":
          await this.display(manager, body);
          break;
        case "announcement.save":
        case "announcement.delete":
          await this.announcement(manager, body);
          break;
        case "playlist.save":
        case "playlist.activate":
        case "playlist.deactivate":
        case "playlist.delete":
          await this.playlist(manager, kindOf(body.kind), body);
          break;
        case "image.rename":
          await this.change(
            manager,
            "UPDATE CLINICQUEUE_HERO_IMAGES SET IMAGE_NAME = :1 WHERE IMAGE_ID = :2",
            [text(body.name, 255), id(body.id)],
          );
          break;
        case "image.delete":
          await manager.query(
            "DELETE FROM CQ_HERO_PL_ITEMS WHERE IMAGE_ID = :1",
            [id(body.id)],
          );
          await this.change(
            manager,
            "DELETE FROM CLINICQUEUE_HERO_IMAGES WHERE IMAGE_ID = :1",
            [id(body.id)],
          );
          break;
        case "imageItem.save":
        case "imageItem.delete":
          await this.imageItem(manager, body);
          break;
        case "video.register":
        case "video.save":
        case "video.delete":
          await this.video(manager, body);
          break;
        case "videoItem.add":
        case "videoItem.toggle":
        case "videoItem.move":
        case "videoItem.delete":
          await this.videoItem(manager, body);
          break;
        default:
          throw new BadRequestException("Unknown content action.");
      }
      return { success: true };
    });
  }

  private mutate<T>(work: (manager: EntityManager) => Promise<T>) {
    return this.tx.run(async (manager) => {
      // All content writers serialize mutations on the display singleton.
      const [display] = await manager.query(
        "SELECT ID FROM CLINIC_QUEUE_DISPLAY WHERE ID = 1 FOR UPDATE",
      );
      if (!display)
        throw new ServiceUnavailableException(
          "Display configuration is missing.",
        );
      return work(manager);
    });
  }

  private async change(
    manager: EntityManager,
    sql: string,
    binds: (number | string)[],
  ) {
    if (!(await manager.query(sql, binds)))
      throw new NotFoundException("Content no longer exists.");
  }

  private playlists(manager: EntityManager, kind: Kind) {
    return manager.query(`SELECT PLAYLIST_ID AS "id", PLAYLIST_NAME AS "name", IS_ACTIVE AS "active"
      FROM ${PLAYLISTS[kind].header} ORDER BY PLAYLIST_NAME, PLAYLIST_ID`);
  }

  private items(manager: EntityManager, kind: Kind) {
    const asset = kind === "image" ? "IMAGE_ID" : "VIDEO_ID";
    return manager.query(`SELECT ITEM_ID AS "id", ${asset} AS "assetId", PLAYLIST_ID AS "playlistId",
      DISPLAY_ORDER AS "order", IS_ACTIVE AS "active" FROM ${PLAYLISTS[kind].items} ORDER BY PLAYLIST_ID, DISPLAY_ORDER, ITEM_ID`);
  }

  private async hasVideo(manager: EntityManager, playlistId?: number) {
    const files: { FILE_NAME: string }[] = await manager.query(
      `SELECT v.FILE_NAME FROM CQ_VIDEO_PLS_ITEMS i
       JOIN CLINIC_QUEUE_VIDEO_PLS p ON p.PLAYLIST_ID = i.PLAYLIST_ID
       JOIN CLINIC_QUEUE_VIDEOS v ON v.VIDEO_ID = i.VIDEO_ID
       WHERE i.IS_ACTIVE = 1 AND v.IS_ACTIVE = 1 AND ${playlistId ? "p.PLAYLIST_ID = :1" : "p.IS_ACTIVE = 1"}`,
      playlistId ? [playlistId] : [],
    );
    for (const file of files)
      if (await this.viewing.localVideo(file.FILE_NAME)) return true;
    return false;
  }

  private async display(
    manager: EntityManager,
    { selected, muted, queueSoundEnabled }: Input,
  ) {
    if (selected !== "IMAGE" && selected !== "VIDEO")
      throw new BadRequestException("Choose Image or Video.");
    const mute = flag(muted);
    const sound =
      queueSoundEnabled === undefined ? null : flag(queueSoundEnabled);
    if (selected === "VIDEO" && !(await this.hasVideo(manager))) {
      throw new UnprocessableEntityException(
        "Activate a playlist with an available video before selecting Video.",
      );
    }
    await manager.query(
      `UPDATE CLINIC_QUEUE_DISPLAY SET SELECTED = :1, IS_VIDEO_MUTED = :2,
        IS_QUEUE_SOUND_ENABLED = COALESCE(CAST(:3 AS NUMBER), IS_QUEUE_SOUND_ENABLED),
        UPDATED_AT = CURRENT_TIMESTAMP WHERE ID = 1`,
      [selected, mute, sound],
    );
  }

  private async announcement(manager: EntityManager, body: Input) {
    if (body.action === "announcement.delete") {
      return this.change(
        manager,
        "DELETE FROM CLINICQUEUE_MARQUEE_ITEMS WHERE ITEM_ID = :1",
        [id(body.id)],
      );
    }
    const values = [text(body.text, 500), id(body.order), flag(body.active)];
    if (body.id == null) {
      await manager.query(
        "INSERT INTO CLINICQUEUE_MARQUEE_ITEMS (TEXT, DISPLAY_ORDER, IS_ACTIVE) VALUES (:1, :2, :3)",
        values,
      );
    } else {
      await this.change(
        manager,
        "UPDATE CLINICQUEUE_MARQUEE_ITEMS SET TEXT = :1, DISPLAY_ORDER = :2, IS_ACTIVE = :3, UPDATED_AT = SYSTIMESTAMP WHERE ITEM_ID = :4",
        [...values, id(body.id)],
      );
    }
  }

  private async playlist(manager: EntityManager, kind: Kind, body: Input) {
    const { header, items } = PLAYLISTS[kind];
    if (body.action === "playlist.save") {
      const name = text(body.name, 255);
      const [duplicate] = await manager.query(
        `SELECT PLAYLIST_ID FROM ${header} WHERE UPPER(PLAYLIST_NAME) = UPPER(:1) AND PLAYLIST_ID <> :2`,
        [name, body.id == null ? 0 : id(body.id)],
      );
      if (duplicate)
        throw new ConflictException(
          "A playlist with that name already exists.",
        );
      if (body.id == null)
        await manager.query(
          `INSERT INTO ${header} (PLAYLIST_NAME) VALUES (:1)`,
          [name],
        );
      else
        await this.change(
          manager,
          `UPDATE ${header} SET PLAYLIST_NAME = :1, UPDATED_AT = SYSTIMESTAMP WHERE PLAYLIST_ID = :2`,
          [name, id(body.id)],
        );
      return;
    }
    const playlistId = id(body.id);
    const [playlist] = await manager.query(
      `SELECT IS_ACTIVE FROM ${header} WHERE PLAYLIST_ID = :1`,
      [playlistId],
    );
    if (!playlist) throw new NotFoundException("Playlist no longer exists.");
    if (body.action === "playlist.activate") {
      if (kind === "video" && !(await this.hasVideo(manager, playlistId))) {
        throw new UnprocessableEntityException(
          "Add an available active video before activating this playlist.",
        );
      }
      await manager.query(
        `UPDATE ${header} SET IS_ACTIVE = 0, UPDATED_AT = SYSTIMESTAMP WHERE IS_ACTIVE = 1`,
      );
      await manager.query(
        `UPDATE ${header} SET IS_ACTIVE = 1, UPDATED_AT = SYSTIMESTAMP WHERE PLAYLIST_ID = :1`,
        [playlistId],
      );
      return;
    }
    if (body.action === "playlist.deactivate") {
      await manager.query(
        `UPDATE ${header} SET IS_ACTIVE = 0, UPDATED_AT = SYSTIMESTAMP WHERE PLAYLIST_ID = :1`,
        [playlistId],
      );
      if (kind === "video" && playlist.IS_ACTIVE === 1) {
        await manager.query(
          "UPDATE CLINIC_QUEUE_DISPLAY SET SELECTED = 'IMAGE', UPDATED_AT = CURRENT_TIMESTAMP WHERE ID = 1 AND SELECTED = 'VIDEO'",
        );
      }
      return;
    }
    const [{ TOTAL }]: { TOTAL: number }[] = await manager.query(
      `SELECT COUNT(*) AS TOTAL FROM ${header}`,
    );
    if (playlist.IS_ACTIVE === 1 || TOTAL <= 1)
      throw new ConflictException(
        "The active or final playlist cannot be deleted.",
      );
    await manager.query(`DELETE FROM ${items} WHERE PLAYLIST_ID = :1`, [
      playlistId,
    ]);
    await manager.query(`DELETE FROM ${header} WHERE PLAYLIST_ID = :1`, [
      playlistId,
    ]);
  }

  private async imageItem(manager: EntityManager, body: Input) {
    const playlist = id(body.playlistId);
    const image = id(body.assetId);
    if (body.action === "imageItem.delete") {
      return this.change(
        manager,
        "DELETE FROM CQ_HERO_PL_ITEMS WHERE PLAYLIST_ID = :1 AND IMAGE_ID = :2",
        [playlist, image],
      );
    }
    await this.requireAsset(manager, "image", playlist, image);
    const value = [id(body.order), flag(body.active), playlist, image];
    const updated = await manager.query(
      "UPDATE CQ_HERO_PL_ITEMS SET DISPLAY_ORDER = :1, IS_ACTIVE = :2, UPDATED_AT = SYSTIMESTAMP WHERE PLAYLIST_ID = :3 AND IMAGE_ID = :4",
      value,
    );
    if (!updated)
      await manager.query(
        "INSERT INTO CQ_HERO_PL_ITEMS (DISPLAY_ORDER, IS_ACTIVE, PLAYLIST_ID, IMAGE_ID) VALUES (:1, :2, :3, :4)",
        value,
      );
  }

  private async video(manager: EntityManager, body: Input) {
    if (body.action === "video.delete") {
      const videoId = id(body.id);
      const [referenced] = await manager.query(
        "SELECT ITEM_ID FROM CQ_VIDEO_PLS_ITEMS WHERE VIDEO_ID = :1 FETCH FIRST 1 ROW ONLY",
        [videoId],
      );
      if (referenced)
        throw new ConflictException(
          "Remove this video from its playlists before deleting it.",
        );
      return this.change(
        manager,
        "DELETE FROM CLINIC_QUEUE_VIDEOS WHERE VIDEO_ID = :1",
        [videoId],
      );
    }
    const name = text(body.name, 255);
    const videoId = body.action === "video.save" ? id(body.id) : 0;
    const [duplicate] = await manager.query(
      "SELECT VIDEO_ID FROM CLINIC_QUEUE_VIDEOS WHERE UPPER(VIDEO_NAME) = UPPER(:1) AND VIDEO_ID <> :2",
      [name, videoId],
    );
    if (duplicate)
      throw new ConflictException("A video with that name already exists.");
    if (body.action === "video.save") {
      return this.change(
        manager,
        "UPDATE CLINIC_QUEUE_VIDEOS SET VIDEO_NAME = :1, IS_ACTIVE = :2 WHERE VIDEO_ID = :3",
        [name, flag(body.active), videoId],
      );
    }
    const filename = text(body.fileName, 255);
    const video = await this.viewing.localVideo(filename);
    if (!video)
      throw new UnprocessableEntityException(
        "The selected MP4 or WebM file is unavailable or too large.",
      );
    const file = await open(join(video.root, video.filename), "r");
    try {
      const header = Buffer.alloc(12);
      const { bytesRead } = await file.read(header, 0, header.length, 0);
      const valid =
        video.mime === "video/mp4"
          ? ascii(header, 4, 4) === "ftyp"
          : header.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
      if (bytesRead < 8 || !valid)
        throw new UnprocessableEntityException(
          "The file does not match its video format.",
        );
    } finally {
      await file.close();
    }
    const [registered] = await manager.query(
      "SELECT VIDEO_ID FROM CLINIC_QUEUE_VIDEOS WHERE UPPER(FILE_NAME) = UPPER(:1)",
      [filename],
    );
    if (registered)
      throw new ConflictException("This file is already registered.");
    const [{ USED }]: { USED: number }[] = await manager.query(
      "SELECT NVL(SUM(FILE_SIZE), 0) AS USED FROM CLINIC_QUEUE_VIDEOS",
    );
    if (USED + video.size > VIDEO_BUDGET)
      throw new UnprocessableEntityException(
        "The video library exceeds 2 GiB.",
      );
    const [[created]]: number[][] = await manager.query(
      `INSERT INTO CLINIC_QUEUE_VIDEOS (VIDEO_NAME, FILE_NAME, VIDEO_URL, MIME_TYPE, FILE_SIZE)
       VALUES (:1, :2, :3, :4, :5) RETURNING VIDEO_ID INTO :6`,
      [
        name,
        filename,
        `pending:${randomUUID()}`,
        video.mime,
        video.size,
        { dir: BIND_OUT, type: NUMBER },
      ],
    );
    await manager.query(
      "UPDATE CLINIC_QUEUE_VIDEOS SET VIDEO_URL = :1 WHERE VIDEO_ID = :2",
      [`/clinicQueue/content/video/${created}`, created],
    );
  }

  private async requireAsset(
    manager: EntityManager,
    kind: Kind,
    playlist: number,
    asset: number,
  ) {
    const [header] = await manager.query(
      `SELECT PLAYLIST_ID FROM ${PLAYLISTS[kind].header} WHERE PLAYLIST_ID = :1`,
      [playlist],
    );
    const [entry] = await manager.query(
      kind === "image"
        ? "SELECT IMAGE_ID FROM CLINICQUEUE_HERO_IMAGES WHERE IMAGE_ID = :1"
        : "SELECT VIDEO_ID FROM CLINIC_QUEUE_VIDEOS WHERE VIDEO_ID = :1 AND IS_ACTIVE = 1",
      [asset],
    );
    if (!header || !entry)
      throw new NotFoundException(
        "The playlist or eligible media asset no longer exists.",
      );
  }

  private async videoItem(manager: EntityManager, body: Input) {
    const playlist = id(body.playlistId);
    if (body.action === "videoItem.add") {
      const video = id(body.assetId);
      await this.requireAsset(manager, "video", playlist, video);
      const [exists] = await manager.query(
        "SELECT ITEM_ID FROM CQ_VIDEO_PLS_ITEMS WHERE PLAYLIST_ID = :1 AND VIDEO_ID = :2",
        [playlist, video],
      );
      if (exists)
        throw new ConflictException("The video is already in this playlist.");
      await manager.query(
        `INSERT INTO CQ_VIDEO_PLS_ITEMS (PLAYLIST_ID, VIDEO_ID, DISPLAY_ORDER)
        SELECT :1, :2, (SELECT NVL(MAX(DISPLAY_ORDER), 0) + 1 FROM CQ_VIDEO_PLS_ITEMS WHERE PLAYLIST_ID = :3)
        FROM DUAL`,
        [playlist, video, playlist],
      );
      return;
    }
    const itemId = id(body.id);
    if (body.action === "videoItem.toggle") {
      return this.change(
        manager,
        "UPDATE CQ_VIDEO_PLS_ITEMS SET IS_ACTIVE = :1 WHERE PLAYLIST_ID = :2 AND ITEM_ID = :3",
        [flag(body.active), playlist, itemId],
      );
    }
    const rows: { ID: number }[] = await manager.query(
      "SELECT ITEM_ID AS ID FROM CQ_VIDEO_PLS_ITEMS WHERE PLAYLIST_ID = :1 ORDER BY DISPLAY_ORDER, ITEM_ID",
      [playlist],
    );
    const position = rows.findIndex((row) => row.ID === itemId);
    if (position < 0)
      throw new NotFoundException("Playlist item no longer exists.");
    const [item] = rows.splice(position, 1);
    if (body.action === "videoItem.move")
      rows.splice(Math.min(id(body.order) - 1, rows.length), 0, item);
    else
      await manager.query("DELETE FROM CQ_VIDEO_PLS_ITEMS WHERE ITEM_ID = :1", [
        itemId,
      ]);
    await manager.query("SET CONSTRAINTS UQ_CQ_VIDEO_PLS_ITEMS_ORDER DEFERRED");
    for (const [index, row] of rows.entries()) {
      await manager.query(
        "UPDATE CQ_VIDEO_PLS_ITEMS SET DISPLAY_ORDER = :1 WHERE ITEM_ID = :2",
        [index + 1, row.ID],
      );
    }
  }
}
