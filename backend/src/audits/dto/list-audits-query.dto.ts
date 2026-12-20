import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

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

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit: number = 50;
}
