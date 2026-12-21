import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { BIND_OUT, NUMBER } from "oracledb";
import { EntityManager } from "typeorm";
import { TransactionService } from "../database/transaction.service";
import {
  PATIENT_PREFIXES,
  PURPOSE_PREFIXES,
  ReserveTicketDto,
  SaveTicketDto,
} from "./queue-issuance.dto";
import { QueueReceiptService, TicketReceipt } from "./queue-receipt.service";
import {
  consultationUsage,
  lockQueueCounter,
  readQueueClock,
  TIMESTAMP_FORMAT,
  MIDNIGHT,
  TODAY,
  type ConsultationSession,
} from "./queue-storage";

type Priority = "URGENT" | "EMERGENCY";
type QueueStatus = "ACTIVE" | "INACTIVE";

@Injectable()
export class QueueIssuanceService {
  constructor(
    private readonly tx: TransactionService,
    private readonly receipts: QueueReceiptService,
  ) {}

  async getStatus() {
    return this.tx.run(async (manager) => {
      const [counter]: { QUEUE_STATUS: QueueStatus }[] = await manager.query(
        "SELECT QUEUE_STATUS FROM CLINIC_QUEUE_TICKET_CURRENT WHERE ID = 1",
      );
      return { success: true, status: counter?.QUEUE_STATUS ?? "ACTIVE" };
    });
  }

  getConsultationStats() {
    return this.tx.run(async (manager) => {
      const { day, hour } = await readQueueClock(manager);
      const limits = await this.readLimits(manager);
      const am = await consultationUsage(
        manager,
        day,
        "AM",
        limits?.AM_LIMIT ?? 20,
      );
      const pm = await consultationUsage(
        manager,
        day,
        "PM",
        limits?.PM_LIMIT ?? 20,
      );
      return {
        success: true,
        configured: Boolean(limits),
        currentSession: hour < 12 ? "AM" : "PM",
        am,
        pm,
      };
    });
  }

  async reserve({ userType, queueType }: ReserveTicketDto) {
    return this.tx.run(async (manager) => {
      const counter = await this.lockCounter(manager);
      const { day } = await readQueueClock(manager);
      const [saved]: { MAX_SUFFIX: number | null }[] = await manager.query(
        `SELECT MAX(TO_NUMBER(REGEXP_SUBSTR(TICKET, '[0-9]+$'))) AS MAX_SUFFIX
         FROM CLINIC_QUEUE_TICKETS WHERE DATETIME >= ${MIDNIGHT}`,
        [day],
      );
      const next = Math.max(counter.CURRENT_COUNT, (saved.MAX_SUFFIX ?? 0) + 1);
      if (!Number.isSafeInteger(next) || next >= Number.MAX_SAFE_INTEGER) {
        throw new ServiceUnavailableException(
          "The queue counter is out of range.",
        );
      }
      const ticket =
        PATIENT_PREFIXES[userType] +
        PURPOSE_PREFIXES[queueType] +
        String(next).padStart(3, "0");
      await manager.query(
        "UPDATE CLINIC_QUEUE_TICKET_CURRENT SET CURRENT_COUNT = :1 WHERE ID = 1",
        [next + 1],
      );
      return {
        ticket,
        reservationKey: this.receipts.sign({
          ticket,
          userType,
          queueType,
          day,
          resetVersion: counter.RESET_VERSION,
        }),
      };
    });
  }

  savePriority(input: SaveTicketDto) {
    const { priority } = input;
    if (priority !== "URGENT" && priority !== "EMERGENCY") {
      throw new BadRequestException({
        code: "INVALID_PRIORITY",
        message: "Priority must be URGENT or EMERGENCY.",
      });
    }
    return this.saveWithPriority(input, priority);
  }

  save(input: SaveTicketDto) {
    return this.saveWithPriority(input, null);
  }

  private async saveWithPriority(
    input: SaveTicketDto,
    priority: Priority | null,
  ) {
    const { ticket, userType, queueType, reservationKey } = input;
    const receipt = this.receipts.verify(reservationKey);
    if (
      receipt.ticket !== ticket ||
      receipt.userType !== userType ||
      receipt.queueType !== queueType
    ) {
      throw new BadRequestException({
        code: "INVALID_RESERVATION",
        message: "The ticket selections do not match the reservation.",
      });
    }

    return this.tx.run(async (manager) => {
      const { RESET_VERSION: resetVersion } = await this.lockCounter(manager);
      let clock = await readQueueClock(manager);
      this.assertCurrentReceipt(receipt, clock.day, resetVersion);

      const existing = await this.findSavedTicket(manager, ticket, clock.day);
      if (existing) {
        if (
          existing.USER_TYPE !== userType ||
          existing.QUEUE_TYPE !== queueType ||
          existing.PRIORITY !== priority
        ) {
          throw new ConflictException({
            code: "CONFLICT",
            message: "This ticket was saved with different details.",
          });
        }
        return { id: existing.ID, ticket, alreadySaved: true as const };
      }

      let capacity:
        | { session: ConsultationSession; count: number; limit: number }
        | undefined;
      if (queueType === "Consultation") {
        const limits = await this.lockLimits(manager);
        // The lock can block across noon or midnight. Use the same clock snapshot for
        // the receipt check, session capacity, and persisted issue time.
        clock = await readQueueClock(manager);
        this.assertCurrentReceipt(receipt, clock.day, resetVersion);
        capacity = await this.checkCapacity(manager, clock, limits);
      }

      const [[id]]: number[][] = await manager.query(
        `INSERT INTO CLINIC_QUEUE_TICKETS (TICKET, DATETIME, USER_TYPE, QUEUE_TYPE, STATUS, PRIORITY)
         VALUES (:1, TO_TIMESTAMP(:2, '${TIMESTAMP_FORMAT}'), :3, :4, 'WAITING', :5)
         RETURNING ID INTO :6`,
        [
          ticket,
          clock.localTime,
          userType,
          queueType,
          priority,
          { dir: BIND_OUT, type: NUMBER },
        ],
      );
      if (!Number.isSafeInteger(id))
        throw new Error("Oracle did not return a valid ticket ID.");
      return {
        id,
        ticket,
        datetime: clock.datetime,
        userType,
        queueType,
        priority,
        ...(capacity && { ...capacity, count: capacity.count + 1 }),
      };
    });
  }

  private async lockCounter(manager: EntityManager) {
    // Read mutable state in a fresh statement after acquiring the singleton lock.
    await lockQueueCounter(manager);
    const [counter]: { CURRENT_COUNT: number; RESET_VERSION: string | null }[] =
      await manager.query(
        `SELECT CURRENT_COUNT, TO_CHAR(LAST_RESET_DATE, 'YYYY-MM-DD"T"HH24:MI:SS') AS RESET_VERSION
       FROM CLINIC_QUEUE_TICKET_CURRENT WHERE ID = 1`,
      );
    return counter;
  }

  private assertCurrentReceipt(
    receipt: TicketReceipt,
    day: string,
    resetVersion: string | null,
  ) {
    if (receipt.day !== day || receipt.resetVersion !== resetVersion) {
      throw new ConflictException({
        code: "CONFLICT",
        message:
          "The ticket reservation is from a previous queue day or reset.",
      });
    }
  }

  private async findSavedTicket(
    manager: EntityManager,
    ticket: string,
    day: string,
  ) {
    const [existing]: {
      ID: number;
      USER_TYPE: string;
      QUEUE_TYPE: string;
      PRIORITY: Priority | null;
    }[] = await manager.query(
      `SELECT ID, USER_TYPE, QUEUE_TYPE, PRIORITY FROM CLINIC_QUEUE_TICKETS
         WHERE ${TODAY}
           AND TICKET = :3
         ORDER BY ID FETCH FIRST 1 ROW ONLY`,
      [day, day, ticket],
    );
    return existing;
  }

  private async lockLimits(manager: EntityManager) {
    const [locked] = await manager.query(
      "SELECT ID FROM CLINIC_QUEUE_CONSULT_LIMIT WHERE ID = 1 FOR UPDATE",
    );
    const limits = locked ? await this.readLimits(manager) : undefined;
    if (!limits) {
      throw new ServiceUnavailableException({
        code: "CONSULT_LIMIT_UNCONFIGURED",
        message: "Consultation limits are not configured.",
      });
    }
    return limits;
  }

  private async readLimits(manager: EntityManager) {
    const [limits]: ({ AM_LIMIT: number; PM_LIMIT: number } | undefined)[] =
      await manager.query(
        "SELECT AM_LIMIT, PM_LIMIT FROM CLINIC_QUEUE_CONSULT_LIMIT WHERE ID = 1",
      );
    return limits;
  }

  private async checkCapacity(
    manager: EntityManager,
    { day, hour }: { day: string; hour: number },
    limits: { AM_LIMIT: number; PM_LIMIT: number },
  ) {
    const session: ConsultationSession = hour < 12 ? "AM" : "PM";
    const limit = session === "AM" ? limits.AM_LIMIT : limits.PM_LIMIT;
    const { count, full } = await consultationUsage(
      manager,
      day,
      session,
      limit,
    );
    if (full) {
      throw new ConflictException({
        code: "CONSULT_LIMIT_REACHED",
        message: "The consultation limit for this session has been reached.",
        session,
        count,
        limit,
      });
    }
    return { session, count, limit };
  }
}
