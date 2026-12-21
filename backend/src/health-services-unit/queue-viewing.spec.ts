import { ConfigService } from "@nestjs/config";
import { EntityManager } from "typeorm";
import { TransactionService } from "../database/transaction.service";
import { QueueViewingService } from "./queue-viewing.service";

describe("public queue reads", () => {
  const query = jest.fn();
  const tx = {
    run: (work: (manager: EntityManager) => Promise<unknown>) =>
      work({ query } as unknown as EntityManager),
  };
  const service = new QueueViewingService(
    tx as TransactionService,
    new ConfigService({}),
  );

  beforeEach(() => query.mockReset());

  it("projects today’s waiting and serving rows and omits audit and staff directory fields", async () => {
    query
      .mockResolvedValueOnce([{ DATETIME: "2026-12-21T12:00:00.000000+08:00" }])
      .mockResolvedValueOnce([]);
    await expect(service.tickets()).resolves.toEqual({ tickets: [] });
    const [sql, binds] = query.mock.calls[1];
    expect(sql).toContain("NVL(STATUS, 'WAITING') IN ('WAITING', 'SERVING')");
    expect(sql).not.toMatch(/VOIDED_BY|VOIDED_AT|SELECT \*/);
    expect(binds).toEqual(["2026-12-21", "2026-12-21"]);
  });

  it("returns stable empty content and falls back to image mode when configuration is missing", async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    await expect(service.images()).resolves.toEqual({
      playlist: null,
      items: [],
    });
    await expect(service.announcements()).resolves.toEqual({ items: [] });
    await expect(service.displayConfig()).resolves.toEqual({
      selected: "IMAGE",
      isVideoMuted: false,
      queueSoundEnabled: false,
    });
    await expect(service.videos()).resolves.toEqual({
      playlist: null,
      items: [],
    });
  });

  it("reads the queue chime independently of video mute", async () => {
    query.mockResolvedValueOnce([
      { SELECTED: "IMAGE", IS_VIDEO_MUTED: 1, IS_QUEUE_SOUND_ENABLED: 1 },
    ]);
    await expect(service.displayConfig()).resolves.toEqual({
      selected: "IMAGE",
      isVideoMuted: true,
      queueSoundEnabled: true,
    });
  });

  it("reads only eligible raster images and loads the blob before leaving the read transaction", async () => {
    const binary = Buffer.from("fixture");
    const getData = jest.fn(async () => binary);
    query.mockResolvedValueOnce([
      { MIME_TYPE: "image/png", IMAGE_BLOB: { getData } },
    ]);
    await expect(service.image(4)).resolves.toEqual({
      mime: "image/png",
      data: binary,
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("IS_ACTIVE = 1"),
      [4],
    );
    expect(getData).toHaveBeenCalledTimes(1);
  });
});
