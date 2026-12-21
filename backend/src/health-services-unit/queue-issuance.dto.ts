import {
  Allow,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export const PATIENT_PREFIXES = { Student: "S", Employee: "E" } as const;
export const PURPOSE_PREFIXES = {
  Consultation: "C",
  "Follow-up": "F",
  "Physical Exam": "P",
  Vaccine: "V",
  Dental: "D",
} as const;

export class TicketSelectionDto {
  @IsIn(Object.keys(PATIENT_PREFIXES))
  userType!: keyof typeof PATIENT_PREFIXES;

  @IsIn(Object.keys(PURPOSE_PREFIXES))
  queueType!: keyof typeof PURPOSE_PREFIXES;
}

export class ReserveTicketDto extends TicketSelectionDto {
  // Accepted for compatibility. Reserving a second time consumes another number.
  @Allow()
  requestKey?: unknown;
}

export class SaveTicketDto extends TicketSelectionDto {
  @Matches(/^[SE][CFPVD][0-9]{3,18}$/)
  ticket!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(2048)
  reservationKey!: string;

  // Public saves ignore this field. The protected route validates it explicitly.
  @Allow()
  priority?: unknown;
}
