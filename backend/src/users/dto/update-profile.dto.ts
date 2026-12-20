import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'John Doe', maxLength: 255 })
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(255)
  displayname?: string;

  @ApiPropertyOptional({ example: 'john.doe@example.com', nullable: true, description: 'null removes the email' })
  @IsOptional() @IsEmail() @MaxLength(255)
  email?: string | null;

  @ApiPropertyOptional({ example: 'https://example.com/me.png', nullable: true, description: 'null removes the avatar' })
  @IsOptional() @IsUrl({ require_protocol: true, require_tld: false, protocols: ['http', 'https'] }) @MaxLength(255)
  avatar?: string | null;
}

export class ChangePasswordDto {
  @ApiProperty({ description: 'Your current password' })
  @IsString() @IsNotEmpty() @MaxLength(255)
  currentPassword: string;

  @ApiProperty({ minLength: 8, maxLength: 72, description: 'bcrypt only uses the first 72 bytes' })
  @IsString() @MinLength(8) @MaxLength(72)
  newPassword: string;
}
