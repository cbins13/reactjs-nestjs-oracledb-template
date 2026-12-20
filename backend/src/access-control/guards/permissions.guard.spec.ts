import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';

function setup(required: string[] | undefined, user?: { roles: string[]; permissions: string[] }) {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(required) } as unknown as Reflector;
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
  return { guard: new PermissionsGuard(reflector), context };
}

describe('PermissionsGuard', () => {
  it('allows routes that declare no permissions, even for anonymous callers', () => {
    expect(setup(undefined).guard.canActivate(setup(undefined).context)).toBe(true);
    const { guard, context } = setup([]);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows a user holding every required permission', () => {
    const { guard, context } = setup(['users.manage', 'roles.manage'], {
      roles: ['admin'],
      permissions: ['users.manage', 'roles.manage', 'audits.view'],
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('denies a user missing one of several required permissions', () => {
    const { guard, context } = setup(['users.manage', 'roles.manage'], { roles: ['admin'], permissions: ['users.manage'] });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('denies a user with no permissions', () => {
    const { guard, context } = setup(['users.manage'], { roles: ['user'], permissions: [] });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('denies when there is no authenticated user', () => {
    const { guard, context } = setup(['users.manage']);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('lets super-admin through without holding the permission explicitly', () => {
    const { guard, context } = setup(['users.manage'], { roles: ['super-admin'], permissions: [] });
    expect(guard.canActivate(context)).toBe(true);
  });
});
