import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';

export class AssignModuleDto {
  @ApiProperty({ example: 1, description: 'Role ID to receive module access' })
  @IsInt()
  @IsPositive()
  roleId: number;

  @ApiPropertyOptional({
    example: 'CRUD',
    maxLength: 100,
    description: 'Permission control string (e.g. CRUD, R, CRU)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  ctrl?: string;
}
