import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { auditContext } from '../audits/audit-context';
import { AuthService } from './auth.service';
import { Public } from './decorators/public.decorator';
import { AuthThrottlerGuard } from './guards/auth-throttler.guard';
import { LoginDto } from './dto/login.dto';
import { RefreshBodyDto } from './dto/refresh-body.dto';
import { LogoutBodyDto } from './dto/logout-body.dto';
import { TokensResponseDto } from './dto/tokens-response.dto';
import { ChangePasswordDto, UpdateProfileDto } from '../users/dto/update-profile.dto';
import { UsersService } from '../users/users.service';
import type { RequestWithUser } from './types/request-with-user';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Public()
  @UseGuards(AuthThrottlerGuard)
  @Post('login')
  @ApiOperation({ summary: 'Authenticate with username/password; returns a JWT access token and an opaque refresh token' })
  @ApiTooManyRequestsResponse({ description: 'Too many attempts for this username; see the Retry-After header' })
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

  @Get('me/profile')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Your own profile with your current roles and permissions' })
  profile(@Req() req: RequestWithUser) {
    return this.auth.profile(req.user.userId);
  }

  @Patch('me/profile')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update your own display name, email or avatar' })
  async updateProfile(@Req() req: RequestWithUser, @Body() dto: UpdateProfileDto) {
    await this.users.update(req.user.userId, dto, auditContext(req));
    return this.auth.profile(req.user.userId);
  }

  @Post('me/password')
  @UseGuards(AuthThrottlerGuard)
  @ApiTooManyRequestsResponse({ description: 'Too many attempts; see the Retry-After header' })
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Change your password; signs out other sessions and returns new tokens for this one' })
  @ApiOkResponse({ type: TokensResponseDto })
  changePassword(@Req() req: RequestWithUser, @Body() dto: ChangePasswordDto): Promise<TokensResponseDto> {
    return this.auth.changePassword(req.user.userId, dto.currentPassword, dto.newPassword, auditContext(req));
  }
}
