import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const USER_SORT_FIELDS = ['id', 'username', 'displayname', 'email', 'userstatus', 'createdon'] as const;

export class ListUsersQueryDto {
  @ApiPropertyOptional({ description: 'Matches username, display name or email, ignoring case' })
  @IsOptional() @IsString() @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE'] })
  @IsOptional() @IsIn(['ACTIVE', 'INACTIVE'])
  status?: string;

  @ApiPropertyOptional({ description: 'Only users holding this role', example: 'admin' })
  @IsOptional() @IsString() @MaxLength(100)
  role?: string;

  @ApiPropertyOptional({ enum: USER_SORT_FIELDS, default: 'id' })
  @IsOptional() @IsIn(USER_SORT_FIELDS)
  sort?: (typeof USER_SORT_FIELDS)[number];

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
