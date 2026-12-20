import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

// What the token claims. Deliberately different from what the database says below.
const staleToken = { sub: 7, username: 'old-name', roles: ['super-admin'], permissions: ['users.manage', 'roles.manage'] };

function setup(user: Record<string, unknown> | null | Error) {
  const config = { get: (key: string) => (key === 'JWT_SECRET' ? 'test-secret' : undefined) };
  const users = {
    findOne: jest.fn(() => (user instanceof Error ? Promise.reject(user) : user ? Promise.resolve(user) : Promise.reject(new NotFoundException()))),
  };
  const accessControl = { forUser: jest.fn().mockResolvedValue({ roles: ['user'], permissions: ['audits.view'] }) };
  const strategy = new JwtStrategy(config as never, users as never, accessControl as never);
  return { strategy, users, accessControl };
}

const active = { id: 7, username: 'ada', userstatus: 'ACTIVE', archived: 0 };

describe('JwtStrategy.validate', () => {
  it('returns the current roles and permissions from the database, not the ones in the token', async () => {
    const { strategy, accessControl } = setup(active);
    const result = await strategy.validate(staleToken);
    expect(accessControl.forUser).toHaveBeenCalledWith(7);
    expect(result).toEqual({ userId: 7, username: 'ada', roles: ['user'], permissions: ['audits.view'] });
  });

  it('removes access immediately when a role is taken away, even though the token still says super-admin', async () => {
    const { strategy, accessControl } = setup(active);
    accessControl.forUser.mockResolvedValue({ roles: [], permissions: [] });
    const result = await strategy.validate(staleToken);
    expect(result.roles).not.toContain('super-admin');
    expect(result.permissions).toEqual([]);
  });

  it.each([
    ['inactive', { ...active, userstatus: 'INACTIVE' }],
    ['archived', { ...active, archived: 1 }],
    ['deleted', null],
  ])('rejects a still-valid token when the user is %s', async (_label, user) => {
    const { strategy, accessControl } = setup(user);
    await expect(strategy.validate(staleToken)).rejects.toThrow(UnauthorizedException);
    expect(accessControl.forUser).not.toHaveBeenCalled();
  });

  it('does not turn an unexpected database failure into a 401', async () => {
    const failure = new Error('ORA-12541: no listener');
    const { strategy } = setup(failure);
    await expect(strategy.validate(staleToken)).rejects.toBe(failure);
  });
});
