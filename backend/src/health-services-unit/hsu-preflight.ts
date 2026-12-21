import type { EntityManager } from "typeorm";

const TABLES = [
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
];
const TRIGGERS = [
  "TRG_CLINIC_QUEUE",
  "TRG_CQ_CONSULT_LIMIT_UPD",
  "TRG_CQ_VIDEO_UPDATED",
  "TRG_CQ_VIDEO_PLS_UPDATED",
  "TRG_CQ_VIDEO_ITEM_UPDATED",
];
const PERMISSIONS = [
  "hsu.admin.view",
  "hsu.admin.edit",
  "hsu.tickets.issue-priority",
  "hsu.directory.view",
  "hsu.directory.create",
  "hsu.directory.edit",
  "hsu.directory.delete",
  "hsu.reports.view",
  "hsu.content.manage",
];

export async function inspectHsuSchema(
  db: Pick<EntityManager, "query">,
  migrations: readonly string[],
) {
  const problems: string[] = [];
  const notes: string[] = [];
  const tableRows: { TABLE_NAME: string }[] = await db.query(
    "SELECT TABLE_NAME FROM USER_TABLES",
  );
  const tables = new Set(tableRows.map(({ TABLE_NAME }) => TABLE_NAME));
  const missingTables = TABLES.filter((table) => !tables.has(table));
  if (missingTables.length)
    problems.push(`Missing HSU tables: ${missingTables.join(", ")}.`);

  const history: { NAME: string }[] = tables.has("TYPEORM_MIGRATIONS")
    ? await db.query('SELECT "name" AS NAME FROM "TYPEORM_MIGRATIONS"')
    : [];
  const recorded = new Set(history.map(({ NAME }) => NAME));
  const pending = migrations.filter((name) => !recorded.has(name));
  if (pending.length)
    problems.push(`Pending migrations: ${pending.join(", ")}.`);

  const privilegeRows: { PRIVILEGE: string }[] = await db.query(
    "SELECT PRIVILEGE FROM SESSION_PRIVS WHERE PRIVILEGE IN ('CREATE TABLE', 'CREATE SEQUENCE', 'CREATE TRIGGER')",
  );
  const privileges = new Set(privilegeRows.map(({ PRIVILEGE }) => PRIVILEGE));
  const missingInstallGrants = [
    "CREATE TABLE",
    "CREATE SEQUENCE",
    "CREATE TRIGGER",
  ].filter((privilege) => !privileges.has(privilege));
  if (pending.length && missingInstallGrants.length) {
    notes.push(
      `This connection lacks installer grants: ${missingInstallGrants.join(", ")}.`,
    );
  }

  const triggerRows: {
    TRIGGER_NAME: string;
    TRIGGER_STATUS: string;
    OBJECT_STATUS: string;
  }[] = await db.query(
    `SELECT t.TRIGGER_NAME, t.STATUS AS TRIGGER_STATUS, o.STATUS AS OBJECT_STATUS
       FROM USER_TRIGGERS t JOIN USER_OBJECTS o ON o.OBJECT_NAME = t.TRIGGER_NAME
       WHERE o.OBJECT_TYPE = 'TRIGGER'`,
  );
  const workingTriggers = new Set(
    triggerRows
      .filter(
        ({ TRIGGER_STATUS, OBJECT_STATUS }) =>
          TRIGGER_STATUS === "ENABLED" && OBJECT_STATUS === "VALID",
      )
      .map(({ TRIGGER_NAME }) => TRIGGER_NAME),
  );
  const invalidTriggers = TRIGGERS.filter(
    (trigger) => !workingTriggers.has(trigger),
  );
  if (invalidTriggers.length)
    problems.push(
      `Missing, disabled, or invalid HSU triggers: ${invalidTriggers.join(", ")}.`,
    );

  if (
    tables.has("CQ_VIDEO_PLS_ITEMS") &&
    tables.has("CLINIC_QUEUE_VIDEO_PLS")
  ) {
    const constraints: { CONSTRAINT_NAME: string }[] = await db.query(
      `SELECT CONSTRAINT_NAME FROM USER_CONSTRAINTS
       WHERE TABLE_NAME = 'CQ_VIDEO_PLS_ITEMS' AND STATUS = 'ENABLED'
         AND VALIDATED = 'VALIDATED' AND DEFERRABLE = 'DEFERRABLE'`,
    );
    for (const constraint of [
      "UQ_CQ_VIDEO_PLS_ITEMS_ORDER",
      "UQ_CQ_VIDEO_PLS_ITEMS_VIDEO",
    ]) {
      if (
        !constraints.some(
          ({ CONSTRAINT_NAME }) => CONSTRAINT_NAME === constraint,
        )
      ) {
        problems.push(
          `${constraint} must be an enabled, validated, deferrable constraint.`,
        );
      }
    }
    const [index] = await db.query(
      `SELECT INDEX_NAME FROM USER_INDEXES WHERE TABLE_NAME = 'CLINIC_QUEUE_VIDEO_PLS'
       AND INDEX_NAME = 'UQ_CQ_VIDEO_PLS_ACTIVE' AND STATUS = 'VALID' AND UNIQUENESS = 'UNIQUE'`,
    );
    if (!index)
      problems.push(
        "The unique active-video-playlist index is missing or invalid.",
      );
  }

  if (tables.has("CLINIC_QUEUE_TICKET_CURRENT")) {
    const rows: { ID: number; CURRENT_COUNT: number; QUEUE_STATUS: string }[] =
      await db.query(
        "SELECT ID, CURRENT_COUNT, QUEUE_STATUS FROM CLINIC_QUEUE_TICKET_CURRENT",
      );
    const [row] = rows;
    if (
      rows.length !== 1 ||
      row?.ID !== 1 ||
      !Number.isSafeInteger(row.CURRENT_COUNT) ||
      row.CURRENT_COUNT < 1 ||
      row.CURRENT_COUNT >= Number.MAX_SAFE_INTEGER ||
      !["ACTIVE", "INACTIVE"].includes(row.QUEUE_STATUS)
    ) {
      problems.push(
        "CLINIC_QUEUE_TICKET_CURRENT requires one valid counter row at ID 1.",
      );
    }
  }
  if (tables.has("CLINIC_QUEUE_CONSULT_LIMIT")) {
    const rows: { ID: number; AM_LIMIT: number; PM_LIMIT: number }[] =
      await db.query(
        "SELECT ID, AM_LIMIT, PM_LIMIT FROM CLINIC_QUEUE_CONSULT_LIMIT",
      );
    const [row] = rows;
    if (
      rows.length !== 1 ||
      row?.ID !== 1 ||
      [row.AM_LIMIT, row.PM_LIMIT].some(
        (limit) => !Number.isInteger(limit) || limit < 0 || limit > 999,
      )
    ) {
      problems.push(
        "CLINIC_QUEUE_CONSULT_LIMIT requires one row at ID 1 with integer limits from 0 to 999.",
      );
    }
  }

  let videoSelected = false;
  if (tables.has("CLINIC_QUEUE_DISPLAY")) {
    const rows: { ID: number; SELECTED: string; IS_VIDEO_MUTED: number }[] =
      await db.query(
        "SELECT ID, SELECTED, IS_VIDEO_MUTED FROM CLINIC_QUEUE_DISPLAY",
      );
    const [row] = rows;
    if (
      rows.length !== 1 ||
      row?.ID !== 1 ||
      !["IMAGE", "VIDEO"].includes(row.SELECTED) ||
      ![0, 1].includes(row.IS_VIDEO_MUTED)
    ) {
      problems.push(
        "CLINIC_QUEUE_DISPLAY requires one valid display row at ID 1.",
      );
    } else videoSelected = row.SELECTED === "VIDEO";
  }

  const permissionRows: { NAME: string }[] = tables.has("PERMISSIONS")
    ? await db.query(
        "SELECT NAME FROM PERMISSIONS WHERE GUARD_NAME = :1 AND NAME LIKE 'hsu.%'",
        ["api"],
      )
    : [];
  const granted = new Set(permissionRows.map(({ NAME }) => NAME));
  const missingPermissions = PERMISSIONS.filter(
    (permission) => !granted.has(permission),
  );
  if (missingPermissions.length)
    problems.push(
      `Missing HSU permission definitions: ${missingPermissions.join(", ")}.`,
    );

  const [clock]: { OFFSET: string }[] = await db.query(
    "SELECT TO_CHAR(SYSTIMESTAMP, 'TZH:TZM') AS OFFSET FROM DUAL",
  );
  if (clock?.OFFSET !== "+08:00") {
    notes.push(
      `Oracle wall clock offset is ${clock?.OFFSET ?? "unknown"}. The board uses Asia/Manila (+08:00). Confirm session and date boundaries.`,
    );
  }
  return {
    problems,
    notes,
    missingTables,
    pending,
    missingInstallGrants,
    videoSelected,
    clockOffset: clock?.OFFSET,
  };
}
