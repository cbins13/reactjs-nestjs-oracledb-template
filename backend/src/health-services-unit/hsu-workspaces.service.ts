import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { BIND_OUT, NUMBER } from "oracledb";
import { TransactionService } from "../database/transaction.service";
import { TIMESTAMP_FORMAT } from "./queue-storage";
import { ReportInput, StaffInput } from "./hsu-workspaces.dto";

function staffValues({
  firstName,
  lastName,
  middleInitial,
  specialization,
}: StaffInput) {
  const values = [
    firstName.trim(),
    lastName.trim(),
    middleInitial?.trim() || null,
    specialization,
  ] as const;
  if (
    !values[0] ||
    !values[1] ||
    Buffer.byteLength(values[0]) > 100 ||
    Buffer.byteLength(values[1]) > 100 ||
    Buffer.byteLength(values[2] ?? "") > 10
  ) {
    throw new BadRequestException(
      "Enter first and last names within 100 bytes each and a middle initial within 10 bytes.",
    );
  }
  return values;
}

@Injectable()
export class HsuWorkspacesService {
  constructor(private readonly tx: TransactionService) {}

  async addStaff(input: StaffInput) {
    const values = staffValues(input);
    return this.tx.run(async (manager) => {
      const [[id]]: number[][] = await manager.query(
        `INSERT INTO CLINIC_DOCTORS_LIST (FIRST_NAME, LAST_NAME, MIDDLE_INITIAL, SPECIALIZATION)
         VALUES (:1, :2, :3, :4) RETURNING ID INTO :5`,
        [...values, { dir: BIND_OUT, type: NUMBER }],
      );
      return { id };
    });
  }

  async updateStaff(id: number, input: StaffInput) {
    const values = staffValues(input);
    return this.tx.run(async (manager) => {
      const affected = await manager.query(
        `UPDATE CLINIC_DOCTORS_LIST SET FIRST_NAME = :1, LAST_NAME = :2, MIDDLE_INITIAL = :3,
           SPECIALIZATION = :4 WHERE ID = :5`,
        [...values, id],
      );
      if (!affected) throw new NotFoundException("Staff entry not found.");
      return { success: true };
    });
  }

  async removeStaff(id: number) {
    return this.tx.run(async (manager) => {
      const affected = await manager.query(
        "DELETE FROM CLINIC_DOCTORS_LIST WHERE ID = :1",
        [id],
      );
      if (!affected) throw new NotFoundException("Staff entry not found.");
      return { success: true };
    });
  }

  async report({ selectedDate, userType, queueType }: ReportInput) {
    const [month, day, year] = selectedDate.split("/").map(Number);
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    if (
      year < 1 ||
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new BadRequestException("Select a valid report date.");
    }
    const values = [selectedDate];
    const filters = ["DATETIME >= TO_DATE(:1, 'FXMM/DD/YYYY')"];
    if (userType !== "ALL")
      filters.push(`USER_TYPE = :${values.push(userType)}`);
    if (queueType !== "ALL")
      filters.push(`QUEUE_TYPE = :${values.push(queueType)}`);
    return this.tx.run(async (manager) => {
      const data = await manager.query(
        `SELECT ID, TICKET, TO_CHAR(DATETIME, '${TIMESTAMP_FORMAT}') AS DATETIME,
           USER_TYPE, QUEUE_TYPE, DOCTOR_NAME, DOCTOR_TYPE, STATUS, PRIORITY
         FROM CLINIC_QUEUE_TICKETS WHERE ${filters.join(" AND ")} ORDER BY DATETIME, ID`,
        values,
      );
      if (!data.length) throw new NotFoundException("No tickets found");
      return { data };
    });
  }
}
