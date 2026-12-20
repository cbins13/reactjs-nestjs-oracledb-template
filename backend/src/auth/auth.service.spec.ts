import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { RefreshToken } from './entities/refresh-token.entity';
import { hashRefreshToken } from './token.utils';

const PASSWORD = 'Correct-Horse-1!';
const HASH = bcrypt.hashSync(PASSWORD, 4);

function makeUser(overrides: Record<string, unknown> = {}) {
  return { id: 7, username: 'ada', password: HASH, userstatus: 'ACTIVE', archived: 0, ...overrides };
}

function setup() {
  const users = { findByUsername: jest.fn(), findOne: jest.fn(), update: jest.fn().mockResolvedValue(undefined) };
  const accessControl = { forUser: jest.fn().mockResolvedValue({ roles: ['admin'], permissions: ['users.manage'] }) };
  const audits = { log: jest.fn().mockResolvedValue(undefined) };
  const jwt = { signAsync: jest.fn().mockResolvedValue('signed.access.token') };
  const config = { get: jest.fn().mockReturnValue(undefined) };
  const refreshRepo = {
    create: jest.fn((v: unknown) => v),
    save: jest.fn().mockResolvedValue(undefined),
    findOne: jest.fn(),
    remove: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const manager = {
    create: jest.fn((_entity: unknown, v: unknown) => v),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const tx = { run: jest.fn((work: (m: typeof manager) => Promise<unknown>) => work(manager)) };

  const service = new AuthService(
    users as never,
    accessControl as never,
    audits as never,
    jwt as never,
    config as never,
    refreshRepo as never,
    tx as never,
  );
  return { service, users, accessControl, audits, jwt, refreshRepo, manager, tx };
}

const auditEvents = (audits: { log: jest.Mock }) => audits.log.mock.calls.map(([, entry]) => entry.event);

describe('AuthService.login', () => {
  it('rejects an unknown username without writing an audit row', async () => {
    const { service, users, audits } = setup();
    users.findByUsername.mockResolvedValue(null);
    await expect(service.login('nobody', PASSWORD)).rejects.toThrow(UnauthorizedException);
    expect(audits.log).not.toHaveBeenCalled();
  });

  it('rejects a wrong password and audits the failure', async () => {
    const { service, users, audits, refreshRepo } = setup();
    users.findByUsername.mockResolvedValue(makeUser());
    await expect(service.login('ada', 'wrong')).rejects.toThrow('Invalid credentials');
    expect(auditEvents(audits)).toEqual(['login_failed']);
    expect(refreshRepo.save).not.toHaveBeenCalled();
  });

  it('rejects an archived account even with the right password', async () => {
    const { service, users, audits, refreshRepo } = setup();
    users.findByUsername.mockResolvedValue(makeUser({ archived: 1 }));
    await expect(service.login('ada', PASSWORD)).rejects.toThrow('Account archived');
    expect(auditEvents(audits)).toEqual(['login_failed']);
    expect(refreshRepo.save).not.toHaveBeenCalled();
  });

  it('rejects an inactive account even with the right password', async () => {
    const { service, users, refreshRepo } = setup();
    users.findByUsername.mockResolvedValue(makeUser({ userstatus: 'INACTIVE' }));
    await expect(service.login('ada', PASSWORD)).rejects.toThrow('Account inactive');
    expect(refreshRepo.save).not.toHaveBeenCalled();
  });

  it('issues tokens, stores only the refresh token hash, and puts roles and permissions in the JWT', async () => {
    const { service, users, jwt, refreshRepo, audits } = setup();
    users.findByUsername.mockResolvedValue(makeUser());

    const result = await service.login('ada', PASSWORD);

    expect(result).toMatchObject({ accessToken: 'signed.access.token', tokenType: 'Bearer', expiresIn: 900 });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 7,
      username: 'ada',
      roles: ['admin'],
      permissions: ['users.manage'],
    });
    const stored = refreshRepo.save.mock.calls[0][0];
    expect(stored.tokenHash).toBe(hashRefreshToken(result.refreshToken));
    expect(stored.tokenHash).not.toBe(result.refreshToken);
    expect(stored.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(auditEvents(audits)).toEqual(['login']);
  });
});

describe('AuthService.refresh', () => {
  const row = (overrides: Record<string, unknown> = {}) => ({
    id: 99,
    expiresAt: new Date(Date.now() + 60_000),
    user: makeUser(),
    ...overrides,
  });

  it('rejects an unknown token', async () => {
    const { service, refreshRepo } = setup();
    refreshRepo.findOne.mockResolvedValue(null);
    await expect(service.refresh('nope')).rejects.toThrow(UnauthorizedException);
  });

  it('looks the token up by hash, never by the raw value', async () => {
    const { service, refreshRepo } = setup();
    refreshRepo.findOne.mockResolvedValue(null);
    await service.refresh('raw-token').catch(() => undefined);
    expect(refreshRepo.findOne.mock.calls[0][0].where).toEqual({ tokenHash: hashRefreshToken('raw-token') });
  });

  it('rejects and deletes an expired token', async () => {
    const { service, refreshRepo } = setup();
    const expired = row({ expiresAt: new Date(Date.now() - 1000) });
    refreshRepo.findOne.mockResolvedValue(expired);
    await expect(service.refresh('t')).rejects.toThrow('Invalid or expired refresh token');
    expect(refreshRepo.remove).toHaveBeenCalledWith(expired);
  });

  it.each([
    ['inactive', { userstatus: 'INACTIVE' }],
    ['archived', { archived: 1 }],
  ])('rejects and deletes the token when the user is %s', async (_label, userChange) => {
    const { service, refreshRepo, jwt } = setup();
    const stale = row({ user: makeUser(userChange) });
    refreshRepo.findOne.mockResolvedValue(stale);
    await expect(service.refresh('t')).rejects.toThrow(UnauthorizedException);
    expect(refreshRepo.remove).toHaveBeenCalledWith(stale);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('rotates: consumes the old token and stores a different new one in one transaction', async () => {
    const { service, refreshRepo, manager, tx } = setup();
    refreshRepo.findOne.mockResolvedValue(row());

    const result = await service.refresh('old-raw');

    expect(tx.run).toHaveBeenCalledTimes(1);
    expect(manager.delete).toHaveBeenCalledWith(RefreshToken, { id: 99 });
    const saved = manager.save.mock.calls[0][0];
    expect(saved.userId).toBe(7);
    expect(saved.tokenHash).toBe(hashRefreshToken(result.refreshToken));
    expect(result.refreshToken).not.toBe('old-raw');
    expect(result.accessToken).toBe('signed.access.token');
  });

  it('rejects a replayed or concurrent refresh when the old token was already consumed', async () => {
    const { service, refreshRepo, manager } = setup();
    refreshRepo.findOne.mockResolvedValue(row());
    manager.delete.mockResolvedValue({ affected: 0 });

    await expect(service.refresh('old-raw')).rejects.toThrow('Invalid or expired refresh token');
    expect(manager.save).not.toHaveBeenCalled();
  });
});

describe('AuthService.logout', () => {
  it('revokes only the given session when a refresh token is supplied', async () => {
    const { service, refreshRepo, audits } = setup();
    await service.logout(7, 'raw');
    expect(refreshRepo.delete).toHaveBeenCalledWith({ userId: 7, tokenHash: hashRefreshToken('raw') });
    expect(audits.log.mock.calls[0][1]).toMatchObject({ event: 'logout', newValues: { reason: 'one_session' } });
  });

  it('revokes every session when no refresh token is supplied', async () => {
    const { service, refreshRepo, audits } = setup();
    await service.logout(7);
    expect(refreshRepo.delete).toHaveBeenCalledWith({ userId: 7 });
    expect(audits.log.mock.calls[0][1]).toMatchObject({ newValues: { reason: 'all_sessions' } });
  });
});

describe('AuthService.changePassword', () => {
  it('rejects an incorrect current password', async () => {
    const { service, users, refreshRepo } = setup();
    users.findOne.mockResolvedValue(makeUser());
    await expect(service.changePassword(7, 'wrong', 'New-Password-2!')).rejects.toThrow(BadRequestException);
    expect(users.update).not.toHaveBeenCalled();
    expect(refreshRepo.delete).not.toHaveBeenCalled();
  });

  it('rejects reusing the current password', async () => {
    const { service, users } = setup();
    users.findOne.mockResolvedValue(makeUser());
    await expect(service.changePassword(7, PASSWORD, PASSWORD)).rejects.toThrow('different');
    expect(users.update).not.toHaveBeenCalled();
  });

  it('updates the password, signs out every session, and returns fresh tokens', async () => {
    const { service, users, refreshRepo } = setup();
    users.findOne.mockResolvedValue(makeUser());

    const result = await service.changePassword(7, PASSWORD, 'New-Password-2!');

    expect(users.update).toHaveBeenCalledWith(7, { password: 'New-Password-2!' }, {});
    expect(refreshRepo.delete).toHaveBeenCalledWith({ userId: 7 });
    // The old sessions are deleted before the new one is stored.
    expect(refreshRepo.delete.mock.invocationCallOrder[0]).toBeLessThan(refreshRepo.save.mock.invocationCallOrder[0]);
    expect(result.refreshToken).toBeTruthy();
  });
});
