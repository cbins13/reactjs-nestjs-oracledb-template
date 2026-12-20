import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const AUDIT_SORT_FIELDS = ['id', 'createdon', 'event', 'auditableType', 'userId'] as const;

export class ListAuditsQueryDto {
  @ApiPropertyOptional({ example: 'User', description: 'Type of the record that changed' })
  @IsOptional() @IsString() @MaxLength(255)
  auditableType?: string;

  @ApiPropertyOptional({ example: '1', description: 'ID of the record that changed' })
  @IsOptional() @IsString() @MaxLength(255)
  auditableId?: string;

  @ApiPropertyOptional({ description: 'ID of the user who made the change' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  userId?: number;

  @ApiPropertyOptional({ example: 'login_failed' })
  @IsOptional() @IsString() @MaxLength(255)
  event?: string;

  @ApiPropertyOptional({ example: 'auth' })
  @IsOptional() @IsString() @MaxLength(255)
  tags?: string;

  @ApiPropertyOptional({ example: '2026-12-01T00:00:00.000Z', description: 'Only events at or after this ISO 8601 time' })
  @IsOptional() @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.999Z', description: 'Only events at or before this ISO 8601 time' })
  @IsOptional() @IsISO8601()
  to?: string;

  @ApiPropertyOptional({ enum: AUDIT_SORT_FIELDS, default: 'id' })
  @IsOptional() @IsIn(AUDIT_SORT_FIELDS)
  sort?: (typeof AUDIT_SORT_FIELDS)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional() @IsIn(['asc', 'desc'])
  dir?: 'asc' | 'desc';

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit: number = 50;
}
