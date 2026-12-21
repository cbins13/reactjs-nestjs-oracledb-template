import { EntityManager } from "typeorm";
import { TransactionService } from "../database/transaction.service";
import { HsuWorkspacesService } from "./hsu-workspaces.service";

describe("HSU directory and reports", () => {
  const query = jest.fn();
  const service = new HsuWorkspacesService({
    run: (work: (manager: EntityManager) => Promise<unknown>) =>
      work({ query } as unknown as EntityManager),
  } as TransactionService);
  beforeEach(() => query.mockReset());

  it("creates a trimmed directory entry without modifying ticket snapshots", async () => {
    query.mockResolvedValueOnce([[4]]);
    await expect(
      service.addStaff({
        firstName: " Tala ",
        lastName: " Santos ",
        middleInitial: "  ",
        specialization: "NURSE",
      }),
    ).resolves.toMatchObject({ id: 4 });
    expect(query.mock.calls[0][1].slice(0, 4)).toEqual([
      "Tala",
      "Santos",
      null,
      "NURSE",
    ]);
    expect(query.mock.calls[0][0]).toContain("INSERT INTO CLINIC_DOCTORS_LIST");
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("rejects names that exceed the Oracle byte limit", async () => {
    await expect(
      service.addStaff({
        firstName: "界".repeat(40),
        lastName: "Santos",
        specialization: "NURSE",
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(query).not.toHaveBeenCalled();
  });

  it("uses an inclusive bound, independently binds filters and includes voided rows", async () => {
    const rows = [{ ID: 1, STATUS: "VOIDED" }];
    query.mockResolvedValueOnce(rows);
    await expect(
      service.report({
        selectedDate: "12/01/2026",
        userType: "ALL",
        queueType: "Dental",
      }),
    ).resolves.toEqual({ data: rows });
    expect(query).toHaveBeenCalledWith(
      expect.stringMatching(/DATETIME >= .*AND QUEUE_TYPE = :2/s),
      ["12/01/2026", "Dental"],
    );
    expect(query.mock.calls[0][0]).not.toMatch(
      /DATETIME <|AND STATUS|AND USER_TYPE/,
    );
  });

  it("rejects impossible dates and returns 404 when the valid report finds no tickets", async () => {
    await expect(
      service.report({
        selectedDate: "02/30/2026",
        userType: "ALL",
        queueType: "ALL",
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(query).not.toHaveBeenCalled();
    query.mockResolvedValueOnce([]);
    await expect(
      service.report({
        selectedDate: "02/28/2026",
        userType: "ALL",
        queueType: "ALL",
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
