import { inspectHsuSchema } from "./hsu-preflight";

describe("HSU rollout preflight", () => {
  it("reports missing migrations and installation privileges without querying absent tables", async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes("USER_TABLES")) return [];
      if (sql.includes("SESSION_PRIVS")) return [{ PRIVILEGE: "CREATE TABLE" }];
      if (sql.includes("SYSTIMESTAMP")) return [{ OFFSET: "+08:00" }];
      if (sql.includes("USER_TRIGGERS")) return [];
      return [];
    });

    const report = await inspectHsuSchema({ query }, [
      "CreateHsuQueueTickets1798243200000",
    ]);

    expect(report.pending).toEqual(["CreateHsuQueueTickets1798243200000"]);
    expect(report.missingTables).toContain("CLINIC_QUEUE_TICKETS");
    expect(report.missingInstallGrants).toContain("CREATE TRIGGER");
    expect(report.problems).not.toHaveLength(0);
    expect(query.mock.calls.every(([sql]) => /^SELECT\b/.test(sql))).toBe(true);
    expect(
      query.mock.calls.some(([sql]) =>
        /FROM ("TYPEORM_MIGRATIONS"|CLINIC_QUEUE_DISPLAY|PERMISSIONS)/.test(
          sql,
        ),
      ),
    ).toBe(false);
  });

  it("distinguishes disabled triggers, missing singleton rows, and a clock offset mismatch", async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes("USER_TABLES"))
        return [
          { TABLE_NAME: "CLINIC_QUEUE_DISPLAY" },
          { TABLE_NAME: "TYPEORM_MIGRATIONS" },
          { TABLE_NAME: "PERMISSIONS" },
        ];
      if (sql.includes("TYPEORM_MIGRATIONS"))
        return [{ NAME: "CreateHsuQueueTickets1798243200000" }];
      if (sql.includes("USER_TRIGGERS"))
        return [
          {
            TRIGGER_NAME: "TRG_CLINIC_QUEUE",
            TRIGGER_STATUS: "DISABLED",
            OBJECT_STATUS: "VALID",
          },
        ];
      if (sql.includes("SYSTIMESTAMP")) return [{ OFFSET: "+00:00" }];
      return [];
    });
    const report = await inspectHsuSchema({ query }, [
      "CreateHsuQueueTickets1798243200000",
    ]);
    expect(report.pending).toEqual([]);
    expect(report.problems).toEqual(
      expect.arrayContaining([
        expect.stringContaining("TRG_CLINIC_QUEUE"),
        expect.stringContaining("CLINIC_QUEUE_DISPLAY"),
        expect.stringContaining("hsu.admin.view"),
      ]),
    );
    expect(report.notes.join(" ")).toContain("+00:00");
  });

  it("allows an installed runtime account to pass without schema creation grants", async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes("USER_TABLES"))
        return [
          "TYPEORM_MIGRATIONS",
          "PERMISSIONS",
          "CLINIC_QUEUE_TICKET_CURRENT",
          "CLINIC_QUEUE_CONSULT_LIMIT",
          "CLINIC_QUEUE_DISPLAY",
          "CLINIC_QUEUE_TICKETS",
          "CLINIC_DOCTORS_LIST",
          "CLINICQUEUE_HERO_IMAGES",
          "CQ_HERO_PLS",
          "CQ_HERO_PL_ITEMS",
          "CLINICQUEUE_MARQUEE_ITEMS",
          "CLINIC_QUEUE_VIDEOS",
          "CLINIC_QUEUE_VIDEO_PLS",
          "CQ_VIDEO_PLS_ITEMS",
        ].map((TABLE_NAME) => ({ TABLE_NAME }));
      if (sql.includes("TYPEORM_MIGRATIONS"))
        return [{ NAME: "CreateHsuQueueTickets1798243200000" }];
      if (sql.includes("USER_TRIGGERS"))
        return [
          "TRG_CLINIC_QUEUE",
          "TRG_CQ_CONSULT_LIMIT_UPD",
          "TRG_CQ_VIDEO_UPDATED",
          "TRG_CQ_VIDEO_PLS_UPDATED",
          "TRG_CQ_VIDEO_ITEM_UPDATED",
        ].map((TRIGGER_NAME) => ({
          TRIGGER_NAME,
          TRIGGER_STATUS: "ENABLED",
          OBJECT_STATUS: "VALID",
        }));
      if (sql.includes("USER_CONSTRAINTS"))
        return [
          "UQ_CQ_VIDEO_PLS_ITEMS_ORDER",
          "UQ_CQ_VIDEO_PLS_ITEMS_VIDEO",
        ].map((CONSTRAINT_NAME) => ({ CONSTRAINT_NAME }));
      if (sql.includes("USER_INDEXES"))
        return [{ INDEX_NAME: "UQ_CQ_VIDEO_PLS_ACTIVE" }];
      if (sql.includes("CURRENT_COUNT"))
        return [{ ID: 1, CURRENT_COUNT: 1, QUEUE_STATUS: "ACTIVE" }];
      if (sql.includes("AM_LIMIT"))
        return [{ ID: 1, AM_LIMIT: 20, PM_LIMIT: 20 }];
      if (sql.includes("IS_VIDEO_MUTED"))
        return [{ ID: 1, SELECTED: "IMAGE", IS_VIDEO_MUTED: 0 }];
      if (sql.includes("FROM PERMISSIONS"))
        return [
          "hsu.admin.view",
          "hsu.admin.edit",
          "hsu.tickets.issue-priority",
          "hsu.directory.view",
          "hsu.directory.create",
          "hsu.directory.edit",
          "hsu.directory.delete",
          "hsu.reports.view",
          "hsu.content.manage",
        ].map((NAME) => ({ NAME }));
      if (sql.includes("SYSTIMESTAMP")) return [{ OFFSET: "+08:00" }];
      return [];
    });

    const report = await inspectHsuSchema({ query }, [
      "CreateHsuQueueTickets1798243200000",
    ]);
    expect(report.problems).toEqual([]);
    expect(report.notes).toEqual([]);
    expect(report.missingInstallGrants).toContain("CREATE TRIGGER");
  });
});
