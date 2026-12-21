import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { EntityManager } from "typeorm";
import { TransactionService } from "../database/transaction.service";
import {
  consultationUsage,
  lockQueueCounter,
  MIDNIGHT,
  readQueueClock,
  TIMESTAMP_FORMAT,
  TODAY,
} from "./queue-storage";

export const ORDINARY_STATUSES = ["WAITING", "SERVING", "COMPLETED"] as const;
export const QUEUE_STATUSES = ["ACTIVE", "INACTIVE"] as const;
type OrdinaryStatus = (typeof ORDINARY_STATUSES)[number];
type QueueStatus = (typeof QUEUE_STATUSES)[number];
type TicketRow = {
  ID: number;
  TICKET: string;
  STATUS: OrdinaryStatus | "VOIDED" | null;
};
type StaffRow = {
  ID: number;
  FIRST_NAME: string;
  LAST_NAME: string;
  MIDDLE_INITIAL: string | null;
  SPECIALIZATION: "PHYSICIAN" | "DENTIST" | "HSU HEAD" | "NURSE";
};

const STAFF_COLUMNS =
  "ID, FIRST_NAME, LAST_NAME, MIDDLE_INITIAL, SPECIALIZATION";
const ASSIGNABLE =
  "SPECIALIZATION IN ('PHYSICIAN', 'DENTIST', 'HSU HEAD', 'NURSE')";

function staffSnapshot(row: StaffRow) {
  const middle = row.MIDDLE_INITIAL?.trim().replace(/\.+$/, "");
  return {
    id: row.ID,
    firstName: row.FIRST_NAME,
    lastName: row.LAST_NAME,
    middleInitial: row.MIDDLE_INITIAL,
    name: [row.FIRST_NAME, middle && `${middle}.`, row.LAST_NAME]
      .filter(Boolean)
      .join(" "),
    specialization: row.SPECIALIZATION,
  };
}

function auditUsername(username: string) {
  let actor = "";
  for (const character of username) {
    if (Buffer.byteLength(actor + character) > 100) break;
    actor += character;
  }
  return actor;
}

function bindings(count: number, start: number) {
  return Array.from({ length: count }, (_, index) => `:${index + start}`).join(
    ", ",
  );
}

@Injectable()
export class QueueAdminService {
  constructor(private readonly tx: TransactionService) {}

  listToday() {
    return this.tx.run(async (manager) => {
      const { day } = await readQueueClock(manager);
      const tickets = await manager.query(
        `SELECT ID AS "id", TICKET AS "ticket", USER_TYPE AS "userType", QUEUE_TYPE AS "queueType",
                TO_CHAR(DATETIME, '${TIMESTAMP_FORMAT}') AS "datetime", STATUS AS "status",
                PRIORITY AS "priority", DOCTOR_NAME AS "doctorName", DOCTOR_TYPE AS "doctorType"
         FROM CLINIC_QUEUE_TICKETS WHERE ${TODAY}
         ORDER BY NVL(STATUS, 'WAITING') DESC, DATETIME, ID`,
        [day, day],
      );
      return { tickets };
    });
  }

  listStaff() {
    return this.tx.run(async (manager) => {
      const rows: StaffRow[] = await manager.query(
        `SELECT ${STAFF_COLUMNS} FROM CLINIC_DOCTORS_LIST WHERE ${ASSIGNABLE}
         AND TRIM(FIRST_NAME) IS NOT NULL AND TRIM(LAST_NAME) IS NOT NULL
         ORDER BY LAST_NAME, FIRST_NAME, MIDDLE_INITIAL, ID`,
      );
      return { staff: rows.map(staffSnapshot) };
    });
  }

  changeStatus(id: number, status: OrdinaryStatus) {
    return this.mutate(async (manager) => {
      const row = await this.findTicket(manager, id);
      if (row.STATUS === "VOIDED")
        throw new ConflictException(
          "Restore this ticket before changing its status.",
        );
      const clear =
        status === "WAITING" ? ", DOCTOR_NAME = NULL, DOCTOR_TYPE = NULL" : "";
      await manager.query(
        `UPDATE CLINIC_QUEUE_TICKETS SET STATUS = :1${clear} WHERE ID = :2`,
        [status, id],
      );
      return { success: true, ticket: row.TICKET, status };
    });
  }

  assign(id: number, doctorId: number) {
    return this.mutate(async (manager) => {
      const row = await this.findTicket(manager, id);
      if (row.STATUS !== "SERVING")
        throw new ConflictException("Only serving tickets can be assigned.");
      const [doctor]: StaffRow[] = await manager.query(
        `SELECT ${STAFF_COLUMNS} FROM CLINIC_DOCTORS_LIST WHERE ID = :1 AND ${ASSIGNABLE}`,
        [doctorId],
      );
      if (!doctor)
        throw new NotFoundException(
          "The selected staff member is unavailable.",
        );
      const { name, specialization } = staffSnapshot(doctor);
      if (Buffer.byteLength(name) > 100) {
        throw new BadRequestException(
          "The selected staff name exceeds the ticket assignment length.",
        );
      }
      await manager.query(
        "UPDATE CLINIC_QUEUE_TICKETS SET DOCTOR_NAME = :1, DOCTOR_TYPE = :2 WHERE ID = :3",
        [name, specialization, id],
      );
      return {
        success: true,
        ticket: {
          ticketId: id,
          ticket: row.TICKET,
          doctorName: name,
          doctorType: specialization,
        },
      };
    });
  }

  voidTicket(id: number, actor: string) {
    return this.mutate(async (manager) => {
      const { day } = await readQueueClock(manager);
      const row = await this.findTicket(manager, id, day);
      if (row.STATUS !== "WAITING" && row.STATUS !== "SERVING") {
        throw new ConflictException(
          "Only waiting or serving tickets can be voided individually.",
        );
      }
      await this.markVoided(manager, [id], actor);
      return { success: true, ticket: row.TICKET, status: "VOIDED" };
    });
  }

  restoreTicket(id: number) {
    return this.mutate(async (manager) => {
      const { day } = await readQueueClock(manager);
      const row = await this.findTicket(manager, id, day);
      if (row.STATUS !== "VOIDED")
        throw new ConflictException("Only voided tickets can be restored.");
      await manager.query(
        `UPDATE CLINIC_QUEUE_TICKETS SET STATUS = 'WAITING', DOCTOR_NAME = NULL, DOCTOR_TYPE = NULL
         WHERE ID = :1`,
        [id],
      );
      return { success: true, ticket: row.TICKET, status: "WAITING" };
    });
  }

  previewBulkVoid() {
    return this.tx.run(async (manager) => {
      const eligible = await this.bulkCandidates(manager);
      return {
        tickets: eligible.map(({ ID, TICKET }) => ({ id: ID, ticket: TICKET })),
      };
    });
  }

  bulkVoid(ids: number[], actor: string) {
    return this.mutate(async (manager) => {
      const eligible = await this.bulkCandidates(manager, ids);
      if (eligible.length)
        await this.markVoided(
          manager,
          eligible.map(({ ID }) => ID),
          actor,
        );
      return { success: true, tickets: eligible.map(({ TICKET }) => TICKET) };
    });
  }

  toggle(status: QueueStatus) {
    return this.mutate(async (manager) => {
      await manager.query(
        "UPDATE CLINIC_QUEUE_TICKET_CURRENT SET QUEUE_STATUS = :1 WHERE ID = 1",
        [status],
      );
      return { success: true, newStatus: status };
    });
  }

  reset() {
    return this.mutate(async (manager) => {
      const resetCount = await manager.query(
        `UPDATE CLINIC_QUEUE_TICKET_CURRENT SET CURRENT_COUNT = 1,
         LAST_RESET_DATE = GREATEST(SYSDATE, NVL(LAST_RESET_DATE + 1 / 86400, SYSDATE))
         WHERE ID = 1`,
      );
      return { success: true, resetCount };
    });
  }

  setLimits(amLimit: number, pmLimit: number) {
    return this.mutate(async (manager) => {
      const { day } = await readQueueClock(manager);
      const affected = await manager.query(
        "UPDATE CLINIC_QUEUE_CONSULT_LIMIT SET AM_LIMIT = :1, PM_LIMIT = :2 WHERE ID = 1",
        [amLimit, pmLimit],
      );
      if (!affected)
        throw new ServiceUnavailableException(
          "Consultation limits are not configured.",
        );
      const am = await consultationUsage(manager, day, "AM", amLimit);
      const pm = await consultationUsage(manager, day, "PM", pmLimit);
      const warning =
        am.count > amLimit || pm.count > pmLimit
          ? "A limit is below the number of consultations already issued. Existing tickets were kept."
          : undefined;
      return { success: true, am, pm, warning };
    });
  }

  private mutate<T>(work: (manager: EntityManager) => Promise<T>) {
    return this.tx.run(async (manager) => {
      // Issuance also takes this lock first, so mutations and capacity checks see committed ticket state.
      await lockQueueCounter(manager);
      return work(manager);
    });
  }

  private async findTicket(manager: EntityManager, id: number, day?: string) {
    const [row]: TicketRow[] = await manager.query(
      day
        ? `SELECT ID, TICKET, STATUS FROM CLINIC_QUEUE_TICKETS WHERE ${TODAY} AND ID = :3`
        : "SELECT ID, TICKET, STATUS FROM CLINIC_QUEUE_TICKETS WHERE ID = :1",
      day ? [day, day, id] : [id],
    );
    if (!row) throw new NotFoundException("Ticket not found.");
    return row;
  }

  private async bulkCandidates(manager: EntityManager, ids?: number[]) {
    const { day, hour, minute } = await readQueueClock(manager);
    const minutes = hour * 60 + minute;
    if (minutes < 12 * 60 || ids?.length === 0) return [];
    const cutoff = minutes >= 17 * 60 + 30 ? 24 : 12;
    const onlyPreviewed = ids ? `AND ID IN (${bindings(ids.length, 4)})` : "";
    const result: Pick<TicketRow, "ID" | "TICKET">[] = await manager.query(
      `SELECT ID, TICKET FROM CLINIC_QUEUE_TICKETS
       WHERE DATETIME >= ${MIDNIGHT} AND DATETIME < TO_DATE(:2, 'YYYY-MM-DD') + NUMTODSINTERVAL(:3, 'HOUR')
         AND NVL(STATUS, 'WAITING') = 'WAITING' AND PRIORITY IS NULL ${onlyPreviewed}
       ORDER BY DATETIME, ID FETCH FIRST 1000 ROWS ONLY`,
      [day, day, cutoff, ...(ids ?? [])],
    );
    return result;
  }

  private markVoided(manager: EntityManager, ids: number[], actor: string) {
    const where =
      ids.length === 1 ? "ID = :2" : `ID IN (${bindings(ids.length, 2)})`;
    return manager.query(
      `UPDATE CLINIC_QUEUE_TICKETS
       SET STATUS = 'VOIDED', VOIDED_AT = SYSTIMESTAMP, VOIDED_BY = :1,
           DOCTOR_NAME = NULL, DOCTOR_TYPE = NULL WHERE ${where}`,
      [auditUsername(actor), ...ids],
    );
  }
}
