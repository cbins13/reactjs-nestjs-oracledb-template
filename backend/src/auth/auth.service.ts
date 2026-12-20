import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { TransactionService } from '../database/transaction.service';
import { UsersService } from '../users/users.service';
import { RefreshToken } from './entities/refresh-token.entity';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import {
  generateOpaqueRefreshToken,
  hashRefreshToken,
  parseDurationToMs,
} from './token.utils';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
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
    const spec =
      this.config.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    return new Date(Date.now() + parseDurationToMs(spec));
  }

  private async signAccessToken(payload: JwtPayload): Promise<{ token: string; expiresIn: number }> {
    const expiresIn = this.accessExpiresSeconds();
    const token = await this.jwtService.signAsync(payload);
    return { token, expiresIn };
  }

  async login(username: string, password: string) {
    const user = await this.usersService.findByUsernameWithRoles(username);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.archived !== 0) {
      throw new UnauthorizedException('Account archived');
    }
    if (user.userstatus !== 'ACTIVE') {
      throw new UnauthorizedException('Account inactive');
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const roles = (user.userRoles ?? [])
      .filter((ur) => ur.role?.status === 'ACTIVE')
      .map((ur) => ur.role.code);

    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      roles,
    };

    const { token: accessToken, expiresIn } =
      await this.signAccessToken(payload);

    const rawRefresh = generateOpaqueRefreshToken();
    const tokenHash = hashRefreshToken(rawRefresh);
    const expiresAt = this.refreshExpiresAt();

    await this.refreshRepo.save(
      this.refreshRepo.create({
        userId: user.id,
        tokenHash,
        expiresAt,
      }),
    );

    return {
      accessToken,
      refreshToken: rawRefresh,
      tokenType: 'Bearer' as const,
      expiresIn,
    };
  }

  async refresh(refreshTokenRaw: string) {
    const tokenHash = hashRefreshToken(refreshTokenRaw);
    const row = await this.refreshRepo.findOne({
      where: { tokenHash },
      relations: ['user', 'user.userRoles', 'user.userRoles.role'],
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

    const roles = (user.userRoles ?? [])
      .filter((ur) => ur.role?.status === 'ACTIVE')
      .map((ur) => ur.role.code);

    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      roles,
    };

    const { token: accessToken, expiresIn } =
      await this.signAccessToken(payload);

    const rawRefresh = generateOpaqueRefreshToken();
    const newHash = hashRefreshToken(rawRefresh);
    const expiresAt = this.refreshExpiresAt();

    // Rotate atomically: consume the old token and store the new one together.
    // If the old token was already consumed (concurrent/replayed refresh), the
    // delete affects 0 rows and the request is rejected.
    await this.tx.run(async (manager) => {
      const result = await manager.delete(RefreshToken, { id: row.id });
      if (!result.affected) {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }
      await manager.save(
        manager.create(RefreshToken, {
          userId: user.id,
          tokenHash: newHash,
          expiresAt,
        }),
      );
    });

    return {
      accessToken,
      refreshToken: rawRefresh,
      tokenType: 'Bearer' as const,
      expiresIn,
    };
  }

  async logout(userId: number, refreshTokenRaw?: string) {
    if (refreshTokenRaw) {
      const tokenHash = hashRefreshToken(refreshTokenRaw);
      const row = await this.refreshRepo.findOne({
        where: { userId, tokenHash },
      });
      if (row) await this.refreshRepo.remove(row);
      return { revoked: true };
    }
    await this.refreshRepo.delete({ userId });
    return { revoked: true };
  }
}
