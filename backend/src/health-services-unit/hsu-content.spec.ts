import { ConfigService } from "@nestjs/config";
import { EntityManager } from "typeorm";
import { TransactionService } from "../database/transaction.service";
import { HsuContentService } from "./hsu-content.service";
import { QueueViewingService } from "./queue-viewing.service";

describe("HSU content maintenance", () => {
  const query = jest.fn();
  const tx = {
    run: (work: (manager: EntityManager) => Promise<unknown>) =>
      work({ query } as unknown as EntityManager),
  } as TransactionService;
  const config = new ConfigService({});
  const service = new HsuContentService(
    tx,
    new QueueViewingService(tx, config),
    config,
  );
  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValueOnce([{ ID: 1 }]);
  });

  it("changes announcement text, order and activity together", async () => {
    query.mockResolvedValueOnce(1);
    await service.command({
      action: "announcement.save",
      id: 3,
      text: " Updated ",
      order: 4,
      active: false,
    });
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining("UPDATE CLINICQUEUE_MARQUEE_ITEMS"),
      ["Updated", 4, 0, 3],
    );
  });

  it("cannot activate video display without a playable active playlist", async () => {
    query.mockResolvedValueOnce([]);
    await expect(
      service.command({
        action: "display.save",
        selected: "VIDEO",
        muted: false,
      }),
    ).rejects.toMatchObject({ status: 422 });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("saves queue sound separately from video mute and preserves it on older requests", async () => {
    query
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce(1);
    await service.command({
      action: "display.save",
      selected: "IMAGE",
      muted: true,
      queueSoundEnabled: false,
    });
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining("IS_QUEUE_SOUND_ENABLED"),
      ["IMAGE", 1, 0],
    );

    await service.command({
      action: "display.save",
      selected: "IMAGE",
      muted: false,
    });
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining("COALESCE"),
      ["IMAGE", 0, null],
    );
  });

  it("reorders video membership transactionally using the deferred order constraint", async () => {
    query.mockResolvedValueOnce([{ ID: 8 }, { ID: 9 }]);
    await service.command({
      action: "videoItem.move",
      playlistId: 2,
      id: 9,
      order: 1,
    });
    expect(query).toHaveBeenNthCalledWith(
      3,
      "SET CONSTRAINTS UQ_CQ_VIDEO_PLS_ITEMS_ORDER DEFERRED",
    );
    expect(query.mock.calls.slice(3).map(([, binds]) => binds)).toEqual([
      [1, 9],
      [2, 8],
    ]);
  });
});
