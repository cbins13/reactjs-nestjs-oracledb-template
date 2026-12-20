import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

// Do not give these fields default values: UpdateUserDto inherits them, so an update that leaves a
// field out would reset it. UsersService.create applies the defaults instead.
export class CreateUserDto {
  @ApiProperty({ example: 'john.doe', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  username: string;

  @ApiProperty({ example: 'secretPassword', maxLength: 255, description: 'Stored as bcrypt hash' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  password: string;

  @ApiProperty({ example: 'John Doe', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  displayname: string;

  @ApiPropertyOptional({ example: 'john.doe@example.com', maxLength: 255 })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' })
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  userstatus?: string;

  @ApiPropertyOptional({ example: 0, default: 0, description: '0 = active record, 1 = archived' })
  @IsOptional()
  @IsNumber()
  archived?: number;
}
