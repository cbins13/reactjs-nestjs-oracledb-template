import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { USER_MODEL_TYPE } from '../access-control/access-control.constants';
import { AuditContext } from '../audits/audit-context';
import { AuditsService } from '../audits/audits.service';
import { AccessControlService } from '../access-control/access-control.service';
import { TransactionService } from '../database/transaction.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { RefreshToken } from './entities/refresh-token.entity';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { generateOpaqueRefreshToken, hashRefreshToken, parseDurationToMs } from './token.utils';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly accessControl: AccessControlService,
    private readonly audits: AuditsService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken)
    private readonly refreshRepo: Repository<RefreshToken>,
    private readonly tx: TransactionService,
  ) {}

  private accessExpiresSeconds(): number {
    const spec = this.config.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    return Math.floor(parseDurationToMs(spec) / 1000);
  }

  private refreshExpiresAt(): Date {
    const spec = this.config.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    return new Date(Date.now() + parseDurationToMs(spec));
  }

  private assertCanSignIn(user: User): void {
    if (user.archived !== 0) throw new UnauthorizedException('Account archived');
    if (user.userstatus !== 'ACTIVE') throw new UnauthorizedException('Account inactive');
  }

  private async signAccessToken(user: User): Promise<string> {
    const { roles, permissions } = await this.accessControl.forUser(user.id);
    const payload: JwtPayload = { sub: user.id, username: user.username, roles, permissions };
    return this.jwtService.signAsync(payload);
  }

  private tokenResponse(accessToken: string, refreshToken: string) {
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer' as const,
      expiresIn: this.accessExpiresSeconds(),
    };
  }

  private auditAuth(ctx: AuditContext, userId: number, event: string, reason?: string) {
    return this.audits.log(ctx, {
      event,
      auditableType: USER_MODEL_TYPE,
      auditableId: userId,
      actorId: userId,
      newValues: reason ? { reason } : undefined,
      tags: 'auth',
    });
  }

  async login(username: string, password: string, ctx: AuditContext = {}) {
    // Unknown usernames are not audited: there is no record to attach the event to, and
    // the attempted name is untrusted input.
    const user = await this.usersService.findByUsername(username);
    if (!user) throw new UnauthorizedException('Invalid credentials');
    try {
      this.assertCanSignIn(user);
    } catch (error) {
      await this.auditAuth(ctx, user.id, 'login_failed', user.archived !== 0 ? 'archived' : 'inactive');
      throw error;
    }
    if (!(await bcrypt.compare(password, user.password))) {
      await this.auditAuth(ctx, user.id, 'login_failed', 'bad_password');
      throw new UnauthorizedException('Invalid credentials');
    }

    const rawRefresh = generateOpaqueRefreshToken();
    await this.refreshRepo.save(
      this.refreshRepo.create({
        userId: user.id,
        tokenHash: hashRefreshToken(rawRefresh),
        expiresAt: this.refreshExpiresAt(),
      }),
    );
    await this.auditAuth(ctx, user.id, 'login');
    return this.tokenResponse(await this.signAccessToken(user), rawRefresh);
  }

  async refresh(refreshTokenRaw: string) {
    const row = await this.refreshRepo.findOne({
      where: { tokenHash: hashRefreshToken(refreshTokenRaw) },
      relations: { user: true },
    });
    if (!row || row.expiresAt < new Date()) {
      if (row) await this.refreshRepo.remove(row);
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = row.user;
    if (!user || user.archived !== 0 || user.userstatus !== 'ACTIVE') {
      await this.refreshRepo.remove(row);
      throw new UnauthorizedException('Invalid credentials');
    }

    const accessToken = await this.signAccessToken(user);
    const rawRefresh = generateOpaqueRefreshToken();
    const newHash = hashRefreshToken(rawRefresh);
    const expiresAt = this.refreshExpiresAt();

    // Rotate atomically: consume the old token and store the new one together.
    // A replayed or concurrent refresh deletes 0 rows and is rejected.
    await this.tx.run(async (manager) => {
      const result = await manager.delete(RefreshToken, { id: row.id });
      if (!result.affected) throw new UnauthorizedException('Invalid or expired refresh token');
      await manager.save(manager.create(RefreshToken, { userId: user.id, tokenHash: newHash, expiresAt }));
    });

    return this.tokenResponse(accessToken, rawRefresh);
  }

  async logout(userId: number, refreshTokenRaw?: string, ctx: AuditContext = {}) {
    if (refreshTokenRaw) {
      await this.refreshRepo.delete({ userId, tokenHash: hashRefreshToken(refreshTokenRaw) });
    } else {
      await this.refreshRepo.delete({ userId });
    }
    await this.auditAuth(ctx, userId, 'logout', refreshTokenRaw ? 'one_session' : 'all_sessions');
    return { revoked: true };
  }
}
