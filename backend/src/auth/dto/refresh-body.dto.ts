import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshBodyDto {
  @ApiProperty({
    description: 'Opaque refresh token returned from login or refresh',
    example: 'base64url-string',
  })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
