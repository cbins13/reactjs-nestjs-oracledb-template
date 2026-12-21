import { Transform } from "class-transformer";
import { IsIn, IsOptional, IsString, Matches } from "class-validator";
import { PATIENT_PREFIXES, PURPOSE_PREFIXES } from "./queue-issuance.dto";

export const STAFF_TYPES = [
  "PHYSICIAN",
  "DENTIST",
  "HSU HEAD",
  "NURSE",
] as const;

export class StaffInput {
  @IsString()
  firstName!: string;

  @IsString()
  lastName!: string;

  @IsOptional()
  @IsString()
  middleInitial?: string | null;

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toUpperCase() : value,
  )
  @IsIn(STAFF_TYPES)
  specialization!: (typeof STAFF_TYPES)[number];
}

export class ReportInput {
  @Matches(/^\d{2}\/\d{2}\/\d{4}$/)
  selectedDate!: string;

  @IsIn(["ALL", ...Object.keys(PATIENT_PREFIXES)])
  userType!: string;

  @IsIn(["ALL", ...Object.keys(PURPOSE_PREFIXES)])
  queueType!: string;
}
