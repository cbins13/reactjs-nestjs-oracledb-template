import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  Max,
  Min,
} from "class-validator";
import { ORDINARY_STATUSES, QUEUE_STATUSES } from "./queue-admin.service";

export class TicketIdDto {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  ticketId!: number;
}

export class TicketStatusDto extends TicketIdDto {
  @IsIn(ORDINARY_STATUSES)
  status!: (typeof ORDINARY_STATUSES)[number];
}

export class AssignStaffDto extends TicketIdDto {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  doctorId!: number;
}

export class BulkVoidDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(Number.MAX_SAFE_INTEGER, { each: true })
  ticketIds!: number[];
}

export class QueueStatusDto {
  @IsIn(QUEUE_STATUSES)
  status!: (typeof QUEUE_STATUSES)[number];
}

export class ConsultationLimitsDto {
  @IsInt()
  @Min(0)
  @Max(999)
  amLimit!: number;

  @IsInt()
  @Min(0)
  @Max(999)
  pmLimit!: number;
}
