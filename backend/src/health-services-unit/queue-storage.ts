import { ServiceUnavailableException } from "@nestjs/common";
import { EntityManager } from "typeorm";

export const TIMESTAMP_FORMAT = 'YYYY-MM-DD"T"HH24:MI:SS.FF6';
export const MIDNIGHT = "TO_DATE(:1, 'YYYY-MM-DD')";
export const TODAY = `DATETIME >= ${MIDNIGHT} AND DATETIME < TO_DATE(:2, 'YYYY-MM-DD') + 1`;
export type ConsultationSession = "AM" | "PM";

export async function lockQueueCounter(manager: EntityManager) {
  const [locked] = await manager.query(
    "SELECT ID FROM CLINIC_QUEUE_TICKET_CURRENT WHERE ID = 1 FOR UPDATE",
  );
  if (!locked)
    throw new ServiceUnavailableException(
      "The queue counter is not configured.",
    );
}

export async function readQueueClock(manager: EntityManager) {
  const [row]: { DATETIME: string }[] = await manager.query(
    `SELECT TO_CHAR(SYSTIMESTAMP, '${TIMESTAMP_FORMAT}TZH:TZM') AS DATETIME FROM DUAL`,
  );
  return {
    datetime: row.DATETIME,
    day: row.DATETIME.slice(0, 10),
    localTime: row.DATETIME.slice(0, 26),
    hour: Number(row.DATETIME.slice(11, 13)),
    minute: Number(row.DATETIME.slice(14, 16)),
  };
}

export async function consultationUsage(
  manager: EntityManager,
  day: string,
  session: ConsultationSession,
  limit: number,
) {
  const startHour = session === "AM" ? 0 : 12;
  const [{ ISSUED: count }]: { ISSUED: number }[] = await manager.query(
    `SELECT COUNT(*) AS ISSUED FROM CLINIC_QUEUE_TICKETS
     WHERE DATETIME >= ${MIDNIGHT} + NUMTODSINTERVAL(:2, 'HOUR')
       AND DATETIME < TO_DATE(:3, 'YYYY-MM-DD') + NUMTODSINTERVAL(:4, 'HOUR')
       AND QUEUE_TYPE = 'Consultation' AND NVL(STATUS, 'WAITING') <> 'VOIDED'`,
    [day, startHour, day, startHour + 12],
  );
  return {
    count,
    limit,
    remaining: Math.max(0, limit - count),
    full: count >= limit,
  };
}
