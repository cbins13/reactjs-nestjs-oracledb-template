import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayUnique, IsArray, IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({ example: 'auditor', description: 'Lowercase letters, digits, dot, dash or underscore' })
  @IsString()
  @MaxLength(100)
  @Matches(/^[a-z0-9][a-z0-9._-]*$/, { message: 'name must start with a lowercase letter or digit and use only a-z, 0-9, ".", "-" or "_"' })
  name: string;

  @ApiPropertyOptional({ type: [String], example: ['audits.view'], description: 'Permission names to grant' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsString({ each: true })
  permissions?: string[];
}

export class UpdateRoleDto {
  @ApiPropertyOptional({ example: 'auditor' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(/^[a-z0-9][a-z0-9._-]*$/, { message: 'name must start with a lowercase letter or digit and use only a-z, 0-9, ".", "-" or "_"' })
  name?: string;

  @ApiPropertyOptional({ type: [String], description: 'Replaces the full set of granted permissions' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsString({ each: true })
  permissions?: string[];
}

export class SetUserRolesDto {
  @ApiProperty({ type: [Number], example: [2], description: 'Replaces the full set of roles assigned to the user' })
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  roleIds: number[];
}
