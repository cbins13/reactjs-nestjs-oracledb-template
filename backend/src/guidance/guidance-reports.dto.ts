import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const YEAR_MESSAGE = { message: 'Enter four-digit years, for example 2025 and 2026.' };

export class GuidanceReportDto {
  @ApiProperty({ example: 2025, description: 'Academic years that start in or after this year' })
  @IsInt(YEAR_MESSAGE) @Min(1000, YEAR_MESSAGE) @Max(9999, YEAR_MESSAGE)
  startYear: number;

  @ApiProperty({ example: 2026, description: 'Academic years that end in or before this year. 2025 to 2026 is only 2025-2026.' })
  @IsInt(YEAR_MESSAGE) @Min(1000, YEAR_MESSAGE) @Max(9999, YEAR_MESSAGE)
  endYear: number;

  @ApiProperty({ example: 'ALL', description: 'A school from the options, or ALL' })
  @IsString() @IsNotEmpty() @MaxLength(100)
  school: string;

  @ApiProperty({ example: 'ALL', description: 'A term from the options, or ALL' })
  @IsString() @IsNotEmpty() @MaxLength(100)
  term: string;

  @ApiPropertyOptional({ type: String, nullable: true, default: 'ALL', description: 'A course from the options, or ALL. Used only with breakdownByCourse.' })
  @IsOptional() @IsString() @MaxLength(100)
  course?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional() @IsBoolean()
  breakdownByCourse?: boolean;
}
