import { EntityManager } from "typeorm";
import { TransactionService } from "../database/transaction.service";
import { PERMISSIONS_KEY } from "../access-control/access-control.constants";
import type { AuditsService } from "../audits/audits.service";
import { HsuWorkspacesController } from "./hsu-workspaces.controller";
import { HsuWorkspacesService } from "./hsu-workspaces.service";

describe("HSU directory and reports", () => {
  const query = jest.fn();
  const log = jest.fn();
  const service = new HsuWorkspacesService(
    {
      run: (work: (manager: EntityManager) => Promise<unknown>) =>
        work({ query } as unknown as EntityManager),
    } as TransactionService,
    { log } as unknown as AuditsService,
  );
  beforeEach(() => {
    query.mockReset();
    log.mockReset();
  });

  const staff = (id: number) => ({
    id,
    firstName: "Tala",
    lastName: "Santos",
    middleInitial: null,
    specialization: "NURSE",
  });

  it("deletes one or several staff entries and audits each one", async () => {
    query.mockResolvedValueOnce([staff(4)]).mockResolvedValueOnce(1);
    await expect(service.removeStaff(4, {})).resolves.toEqual({
      success: true,
    });
    query.mockResolvedValueOnce([staff(5), staff(6)]).mockResolvedValueOnce(2);
    await expect(service.removeManyStaff([5, 6], {})).resolves.toEqual({
      deleted: 2,
    });
    expect(query).toHaveBeenLastCalledWith(
      "DELETE FROM CLINIC_DOCTORS_LIST WHERE ID IN (:1, :2)",
      [5, 6],
    );
    expect(log.mock.calls.map(([, entry]) => entry.auditableId)).toEqual([
      4, 5, 6,
    ]);
    expect(log.mock.calls[0][1]).toMatchObject({
      event: "deleted",
      auditableType: "HsuStaff",
      oldValues: { lastName: "Santos" },
    });
  });

  it("deletes no staff when one is missing", async () => {
    query.mockResolvedValueOnce([]);
    await expect(service.removeStaff(9, {})).rejects.toMatchObject({
      status: 404,
    });
    query.mockResolvedValueOnce([staff(5)]);
    await expect(service.removeManyStaff([5, 9], {})).rejects.toMatchObject({
      status: 404,
    });
    expect(query).toHaveBeenCalledTimes(2);
    expect(log).not.toHaveBeenCalled();
  });

  it("requires the delete permission for both deletes", () => {
    const { remove, removeMany } = HsuWorkspacesController.prototype;
    for (const target of [remove, removeMany])
      expect(Reflect.getMetadata(PERMISSIONS_KEY, target)).toEqual([
        "hsu.directory.delete",
      ]);
  });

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
