import 'reflect-metadata';
import { BadRequestException, ConflictException, NotFoundException, ValidationPipe } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

function makeUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 7,
    username: 'ada',
    email: null,
    displayname: 'Ada',
    userstatus: 'ACTIVE',
    archived: 0,
    avatar: null,
    organizationId: 'org',
    password: 'hash',
    ...overrides,
  };
}

function setup(user = makeUser()) {
  const repo = {
    create: jest.fn((u: Record<string, unknown>) => ({ ...u })),
    findOneBy: jest.fn().mockResolvedValue(user),
    save: jest.fn((u: Record<string, unknown>) => Promise.resolve(u)),
  };
  const refreshTokens = { delete: jest.fn().mockResolvedValue({ affected: 2 }) };
  const audits = { log: jest.fn().mockResolvedValue(undefined) };
  const roles = {
    wouldRemoveLastSuperAdmin: jest.fn().mockResolvedValue(false),
    clearUserAccess: jest.fn().mockResolvedValue(undefined),
    rolesForUsers: jest.fn().mockResolvedValue(new Map()),
  };
  /** Users 7 and 8 exist. */
  const manager = {
    find: jest.fn((_entity: unknown, { where }: { where: { id: { value: number[] } } }) =>
      Promise.resolve([7, 8].filter((id) => where.id.value.includes(id)).map((id) => ({ ...user, id })))),
    delete: jest.fn().mockResolvedValue({}),
  };
  const tx = { run: (work: (m: unknown) => unknown) => work(manager) };
  const service = new UsersService(repo as never, refreshTokens as never, audits as never, roles as never, tx as never);
  return { service, repo, refreshTokens, audits, roles, user, manager };
}

describe('UsersService.update: session revocation', () => {
  it('revokes every refresh token when a user is set INACTIVE', async () => {
    const { service, refreshTokens } = setup();
    await service.update(7, { userstatus: 'INACTIVE' }, { userId: 1 });
    expect(refreshTokens.delete).toHaveBeenCalledWith({ userId: 7 });
  });

  it('revokes every refresh token when a user is archived', async () => {
    const { service, refreshTokens } = setup();
    await service.update(7, { archived: 1 }, { userId: 1 });
    expect(refreshTokens.delete).toHaveBeenCalledWith({ userId: 7 });
  });

  it('revokes after the change is saved, not before', async () => {
    const { service, repo, refreshTokens } = setup();
    await service.update(7, { userstatus: 'INACTIVE' }, { userId: 1 });
    expect(repo.save.mock.invocationCallOrder[0]).toBeLessThan(refreshTokens.delete.mock.invocationCallOrder[0]);
  });

  it('leaves sessions alone for an unrelated edit', async () => {
    const { service, refreshTokens } = setup();
    await service.update(7, { displayname: 'Ada Lovelace' }, { userId: 1 });
    expect(refreshTokens.delete).not.toHaveBeenCalled();
  });

  it('leaves sessions alone when a user is activated', async () => {
    const { service, refreshTokens } = setup(makeUser({ userstatus: 'INACTIVE' }));
    await service.update(7, { userstatus: 'ACTIVE' }, { userId: 1 });
    expect(refreshTokens.delete).not.toHaveBeenCalled();
  });

  it('does not let a user deactivate themselves, and revokes nothing', async () => {
    const { service, repo, refreshTokens } = setup();
    await expect(service.update(7, { userstatus: 'INACTIVE' }, { userId: 7 })).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
    expect(refreshTokens.delete).not.toHaveBeenCalled();
  });

  it('hashes a new password and never writes it to the audit log', async () => {
    const { service, audits, repo } = setup();
    await service.update(7, { password: 'Plain-Text-1!' }, { userId: 7 });
    expect(repo.save.mock.calls[0][0].password).not.toBe('Plain-Text-1!');
    const entry = audits.log.mock.calls[0][1];
    expect(entry.newValues).toEqual({ passwordChanged: true });
    expect(JSON.stringify(entry)).not.toContain('Plain-Text-1!');
  });
});

/** Runs a request body through the same validation as main.ts. */
function parse<T>(metatype: new () => T, body: object): Promise<T> {
  const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });
  return pipe.transform(body, { type: 'body', metatype });
}

describe('PATCH /users/:id body', () => {
  it('contains only the fields that were sent', async () => {
    const dto = await parse(UpdateUserDto, { displayname: 'Ada Lovelace' });
    expect(JSON.parse(JSON.stringify(dto))).toEqual({ displayname: 'Ada Lovelace' });
  });

  it('does not reactivate or un-archive a user when only the name changes', async () => {
    const { service, repo } = setup(makeUser({ userstatus: 'INACTIVE', archived: 1 }));
    await service.update(7, await parse(UpdateUserDto, { displayname: 'Ada Lovelace' }), { userId: 1 });
    expect(repo.save.mock.calls[0][0]).toMatchObject({ displayname: 'Ada Lovelace', userstatus: 'INACTIVE', archived: 1 });
  });
});

describe('UsersService.create', () => {
  const body = { username: 'grace', password: 'Plain-Text-1!', displayname: 'Grace' };

  it('makes a new user active and not archived by default', async () => {
    const { service, repo } = setup();
    repo.findOneBy.mockResolvedValue(null);
    await service.create(await parse(CreateUserDto, body), { userId: 1 });
    expect(repo.save.mock.calls[0][0]).toMatchObject({ userstatus: 'ACTIVE', archived: 0 });
  });

  it('keeps the status and archived values that were sent', async () => {
    const { service, repo } = setup();
    repo.findOneBy.mockResolvedValue(null);
    await service.create(await parse(CreateUserDto, { ...body, userstatus: 'INACTIVE', archived: 1 }), { userId: 1 });
    expect(repo.save.mock.calls[0][0]).toMatchObject({ userstatus: 'INACTIVE', archived: 1 });
  });
});

describe('Deleting users', () => {
  it('does not let a user delete themselves, alone or in a selection', async () => {
    const { service, manager } = setup();
    await expect(service.remove(7, { userId: 7 })).rejects.toThrow('own account');
    await expect(service.removeMany([7, 8], { userId: 7 })).rejects.toThrow('own account');
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('does not delete the last super-admins, and checks the selection as a group', async () => {
    const { service, manager, roles } = setup();
    roles.wouldRemoveLastSuperAdmin.mockResolvedValue(true);
    await expect(service.remove(7, { userId: 1 })).rejects.toThrow(ConflictException);
    await expect(service.removeMany([7, 8], { userId: 1 })).rejects.toThrow(ConflictException);
    expect(roles.wouldRemoveLastSuperAdmin).toHaveBeenLastCalledWith(manager, [7, 8]);
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('deletes nothing when one no longer exists', async () => {
    const { service, manager, roles, audits } = setup();
    await expect(service.remove(99, { userId: 1 })).rejects.toThrow('User #99 not found');
    await expect(service.removeMany([7, 99], { userId: 1 })).rejects.toThrow(NotFoundException);
    expect(manager.delete).not.toHaveBeenCalled();
    expect(roles.clearUserAccess).not.toHaveBeenCalled();
    expect(audits.log).not.toHaveBeenCalled();
  });

  it('deletes the users, clears their access in the same transaction and audits each one', async () => {
    const { service, manager, roles, audits } = setup();
    await expect(service.removeMany([7, 8], { userId: 1 })).resolves.toEqual({ deleted: 2 });
    expect(manager.delete).toHaveBeenCalledTimes(1);
    expect(roles.clearUserAccess).toHaveBeenCalledWith(manager, [7, 8]);
    expect(audits.log.mock.calls.map(([, entry]) => [entry.event, entry.auditableId])).toEqual([['deleted', 7], ['deleted', 8]]);
    expect(JSON.stringify(audits.log.mock.calls)).not.toContain('hash');
  });
});
