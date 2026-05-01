import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class LogoutBodyDto {
  @ApiPropertyOptional({
    description:
      'If provided, revokes only this refresh session; otherwise revokes all refresh tokens for the authenticated user',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
