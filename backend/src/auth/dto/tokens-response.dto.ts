import { ApiProperty } from '@nestjs/swagger';

export class TokensResponseDto {
  @ApiProperty()
  accessToken: string;

  @ApiProperty({
    description:
      'Opaque token — store securely; use with /auth/refresh or /auth/logout',
  })
  refreshToken: string;

  @ApiProperty({ example: 'Bearer', enum: ['Bearer'] })
  tokenType: 'Bearer';

  @ApiProperty({ description: 'Access token TTL in seconds', example: 900 })
  expiresIn: number;
}
