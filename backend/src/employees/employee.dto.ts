import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

const STATUSES = ['ACTIVE', 'INACTIVE'];
export const EMPLOYEE_SORT_FIELDS = ['id', 'employeeNo', 'name', 'department', 'status', 'hiredOn'] as const;

export class CreateEmployeeDto {
  @ApiProperty({ example: 'E-0001', maxLength: 50 })
  @IsString() @IsNotEmpty() @MaxLength(50)
  employeeNo: string;

  @ApiProperty({ example: 'Maria Santos', maxLength: 255 })
  @IsString() @IsNotEmpty() @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ type: String, example: 'Finance', maxLength: 255, nullable: true })
  @IsOptional() @IsString() @MaxLength(255)
  department?: string | null;

  @ApiProperty({ enum: STATUSES })
  @IsIn(STATUSES)
  status: string;

  @ApiProperty({ example: '2026-01-05', description: 'YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'hiredOn must be a date like 2026-01-05' })
  @IsISO8601({ strict: true }, { message: 'hiredOn must be a real date' })
  hiredOn: string;
}

/** Same rules, but every field may be left out. skipNullProperties: false still rejects null for required fields. */
export class UpdateEmployeeDto extends PartialType(CreateEmployeeDto, { skipNullProperties: false }) {}

export class ListEmployeesQueryDto {
  @ApiPropertyOptional({ description: 'Matches name or employee number, ignoring case' })
  @IsOptional() @IsString() @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional() @IsIn(STATUSES)
  status?: string;

  @ApiPropertyOptional({ enum: EMPLOYEE_SORT_FIELDS, default: 'id' })
  @IsOptional() @IsIn(EMPLOYEE_SORT_FIELDS)
  sort?: (typeof EMPLOYEE_SORT_FIELDS)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional() @IsIn(['asc', 'desc'])
  dir?: 'asc' | 'desc';

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit: number = 20;
}
