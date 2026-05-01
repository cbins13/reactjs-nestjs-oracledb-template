import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive } from 'class-validator';

export class AssignRoleDto {
  @ApiProperty({ example: 1, description: 'User ID to assign the role to' })
  @IsInt()
  @IsPositive()
  userId: number;
}
