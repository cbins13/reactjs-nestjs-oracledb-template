import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AccessControlService } from '../../access-control/access-control.service';
import { UsersService } from '../../users/users.service';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { getJwtSecret } from '../jwt-secret';

export interface JwtUser {
  userId: number;
  username: string;
  roles: string[];
  permissions: string[];
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
    private readonly accessControl: AccessControlService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(config),
    });
  }

  /**
   * The signature and expiry are already verified. Identity, status and access are then read
   * from the database on every request instead of trusted from the token, so deactivating a
   * user or changing their roles or permissions takes effect on their next request, not when
   * their access token expires. The roles and permissions inside the token are not used.
   */
  async validate(payload: JwtPayload): Promise<JwtUser> {
    const user = await this.users.findOne(payload.sub).catch((error: unknown) => {
      if (error instanceof NotFoundException) return null;
      throw error;
    });
    if (!user || user.archived !== 0 || user.userstatus !== 'ACTIVE') {
      throw new UnauthorizedException('Account is no longer active');
    }
    const { roles, permissions } = await this.accessControl.forUser(user.id);
    return { userId: user.id, username: user.username, roles, permissions };
  }
}
