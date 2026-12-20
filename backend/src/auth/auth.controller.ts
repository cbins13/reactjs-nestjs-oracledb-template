import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { auditContext } from '../audits/audit-context';
import { AuthService } from './auth.service';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { RefreshBodyDto } from './dto/refresh-body.dto';
import { LogoutBodyDto } from './dto/logout-body.dto';
import { TokensResponseDto } from './dto/tokens-response.dto';
import type { RequestWithUser } from './types/request-with-user';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Authenticate with username/password; returns a JWT access token and an opaque refresh token' })
  @ApiOkResponse({ type: TokensResponseDto })
  login(@Body() dto: LoginDto, @Req() req: Request): Promise<TokensResponseDto> {
    return this.auth.login(dto.username, dto.password, auditContext(req));
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Exchange a valid refresh token for new access + refresh tokens (rotation)' })
  @ApiOkResponse({ type: TokensResponseDto })
  refresh(@Body() dto: RefreshBodyDto): Promise<TokensResponseDto> {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('logout')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Revoke refresh token(s); body.refreshToken targets one session, otherwise all sessions for this user',
  })
  logout(@Req() req: RequestWithUser, @Body() dto: LogoutBodyDto): Promise<{ revoked: boolean }> {
    return this.auth.logout(req.user.userId, dto.refreshToken, auditContext(req));
  }

  @Get('me')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Return identity from the validated access token' })
  me(@Req() req: RequestWithUser) {
    return {
      userId: req.user.userId,
      username: req.user.username,
      roles: req.user.roles,
      permissions: req.user.permissions,
    };
  }
}
