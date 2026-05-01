import { Request } from 'express';
import type { JwtUser } from '../strategies/jwt.strategy';

export interface RequestWithUser extends Request {
  user: JwtUser;
}
