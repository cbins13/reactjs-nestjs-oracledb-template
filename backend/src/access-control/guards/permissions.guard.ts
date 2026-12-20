import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY, SUPER_ADMIN_ROLE } from '../access-control.constants';
import type { RequestWithUser } from '../../auth/types/request-with-user';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const user = context.switchToHttp().getRequest<RequestWithUser>().user;
    if (user?.roles.includes(SUPER_ADMIN_ROLE)) return true;
    if (user && required.every((p) => user.permissions.includes(p))) return true;
    throw new ForbiddenException('Missing required permission');
  }
}
