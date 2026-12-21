import { EntityManager } from "typeorm";
import { TransactionService } from "../database/transaction.service";
import { QueueAdminService } from "./queue-admin.service";

const datetime = "2026-12-21T17:30:00.000000+08:00";
const issued = { ID: 7, TICKET: "SC007", STATUS: "SERVING" };

describe("HSU queue administration", () => {
  const query = jest.fn();
  const service = new QueueAdminService({
    run: (work: (manager: EntityManager) => Promise<unknown>) =>
      work({ query } as unknown as EntityManager),
  } as TransactionService);

  beforeEach(() => query.mockReset());

  it("advances the recorded reset version even if two resets occur in the same Oracle second", async () => {
    query.mockResolvedValueOnce([{ ID: 1 }]).mockResolvedValueOnce(1);
    await expect(service.reset()).resolves.toMatchObject({ resetCount: 1 });
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(
        /GREATEST\(SYSDATE, NVL\(LAST_RESET_DATE \+ 1 \/ 86400, SYSDATE\)\)/,
      ),
    );
  });

  it("changes a specific ticket and clears assignment when returning it to waiting", async () => {
    query
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([issued])
      .mockResolvedValueOnce(1);
    await expect(service.changeStatus(7, "WAITING")).resolves.toMatchObject({
      ticket: "SC007",
      status: "WAITING",
    });
    expect(query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("DOCTOR_NAME = NULL"),
      ["WAITING", 7],
    );
  });

  it("does not change a voided ticket through the ordinary status action", async () => {
    query
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([{ ...issued, STATUS: "VOIDED" }]);
    await expect(service.changeStatus(7, "SERVING")).rejects.toMatchObject({
      status: 409,
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("voids an eligible ticket with the signed-in actor and preserves its code", async () => {
    query
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([{ DATETIME: datetime }])
      .mockResolvedValueOnce([issued])
      .mockResolvedValueOnce(1);
    await expect(service.voidTicket(7, "hsu-staff")).resolves.toMatchObject({
      ticket: "SC007",
      status: "VOIDED",
    });
    expect(query).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining("VOIDED_AT = SYSTIMESTAMP"),
      ["hsu-staff", 7],
    );
  });

  it("restores a voided ticket without overwriting issue time or audit fields", async () => {
    query
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([{ DATETIME: datetime }])
      .mockResolvedValueOnce([{ ...issued, STATUS: "VOIDED" }])
      .mockResolvedValueOnce(1);
    await expect(service.restoreTicket(7)).resolves.toMatchObject({
      ticket: "SC007",
      status: "WAITING",
    });
    expect(query).toHaveBeenNthCalledWith(
      4,
      expect.stringMatching(
        /^UPDATE .*SET STATUS = 'WAITING', DOCTOR_NAME = NULL, DOCTOR_TYPE = NULL\s+WHERE ID = :1$/,
      ),
      [7],
    );
  });

  it("previews only AM tickets at noon and none before noon", async () => {
    query.mockResolvedValueOnce([
      { DATETIME: "2026-12-21T11:59:59.000000+08:00" },
    ]);
    await expect(service.previewBulkVoid()).resolves.toMatchObject({
      tickets: [],
    });
    expect(query).toHaveBeenCalledTimes(1);
    query
      .mockResolvedValueOnce([{ DATETIME: "2026-12-21T12:00:00.000000+08:00" }])
      .mockResolvedValueOnce([]);
    await service.previewBulkVoid();
    expect(query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("PRIORITY IS NULL"),
      ["2026-12-21", "2026-12-21", 12],
    );
  });

  it("rechecks only previewed IDs and voids only eligible rows at 17:30", async () => {
    query
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([{ DATETIME: datetime }])
      .mockResolvedValueOnce([{ ID: 7, TICKET: "SC007" }])
      .mockResolvedValueOnce(1);
    await expect(service.bulkVoid([7, 9], "hsu-staff")).resolves.toMatchObject({
      tickets: ["SC007"],
    });
    expect(query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("ID IN (:4, :5)"),
      ["2026-12-21", "2026-12-21", 24, 7, 9],
    );
    expect(query).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining("WHERE ID = :2"),
      ["hsu-staff", 7],
    );
  });

  it("reports when new limits are below issued counts", async () => {
    query
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([{ DATETIME: datetime }])
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce([{ ISSUED: 3 }])
      .mockResolvedValueOnce([{ ISSUED: 1 }]);
    await expect(service.setLimits(2, 5)).resolves.toMatchObject({
      am: { count: 3, limit: 2 },
      pm: { count: 1, limit: 5 },
      warning: expect.any(String),
    });
  });

  it("snapshots a selected directory entry only onto a serving ticket", async () => {
    query
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([issued])
      .mockResolvedValueOnce([
        {
          ID: 6,
          FIRST_NAME: "Tala",
          LAST_NAME: "Santos",
          MIDDLE_INITIAL: "D.",
          SPECIALIZATION: "NURSE",
        },
      ])
      .mockResolvedValueOnce(1);
    await expect(service.assign(7, 6)).resolves.toMatchObject({
      ticket: {
        ticketId: 7,
        ticket: "SC007",
        doctorName: "Tala D. Santos",
        doctorType: "NURSE",
      },
    });
    expect(query).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining("DOCTOR_NAME = :1"),
      ["Tala D. Santos", "NURSE", 7],
    );
  });
});
