import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditsModule } from '../audits/audits.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RefreshToken } from './entities/refresh-token.entity';
import { AuthThrottlerGuard } from './guards/auth-throttler.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { getJwtSecret } from './jwt-secret';
import { JwtStrategy } from './strategies/jwt.strategy';
import { parseDurationToMs } from './token.utils';

/** An environment value as a positive integer, or the fallback when unset or invalid. */
function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

@Module({
  imports: [
    UsersModule,
    AccessControlModule,
    AuditsModule,
    TypeOrmModule.forFeature([RefreshToken]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    // Applies only to routes that opt in with AuthThrottlerGuard (login, password change).
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          limit: positiveInt(config.get<string>('AUTH_RATE_LIMIT'), 5),
          ttl: positiveInt(config.get<string>('AUTH_RATE_WINDOW_SECONDS'), 60) * 1000,
        },
      ],
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        secret: getJwtSecret(config),
        signOptions: {
          expiresIn: Math.floor(
            parseDurationToMs(
              config.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m',
            ) / 1000,
          ),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, JwtAuthGuard, AuthThrottlerGuard],
  exports: [AuthService, JwtAuthGuard],
})
export class AuthModule {}
