import 'reflect-metadata';
import { BadRequestException, ConflictException, ValidationPipe } from '@nestjs/common';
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
    remove: jest.fn().mockResolvedValue(undefined),
  };
  const refreshTokens = { delete: jest.fn().mockResolvedValue({ affected: 2 }) };
  const audits = { log: jest.fn().mockResolvedValue(undefined) };
  const roles = {
    isLastSuperAdmin: jest.fn().mockResolvedValue(false),
    clearUserAccess: jest.fn().mockResolvedValue(undefined),
    rolesForUsers: jest.fn().mockResolvedValue(new Map()),
  };
  const service = new UsersService(repo as never, refreshTokens as never, audits as never, roles as never);
  return { service, repo, refreshTokens, audits, roles, user };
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

describe('UsersService.remove', () => {
  it('does not let a user delete themselves', async () => {
    const { service, repo } = setup();
    await expect(service.remove(7, { userId: 7 })).rejects.toThrow('own account');
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('does not delete the last super-admin', async () => {
    const { service, repo, roles } = setup();
    roles.isLastSuperAdmin.mockResolvedValue(true);
    await expect(service.remove(7, { userId: 1 })).rejects.toThrow(ConflictException);
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('deletes the user, clears their access and audits it', async () => {
    const { service, repo, roles, audits } = setup();
    await service.remove(7, { userId: 1 });
    expect(repo.remove).toHaveBeenCalled();
    expect(roles.clearUserAccess).toHaveBeenCalledWith(7);
    expect(audits.log.mock.calls[0][1]).toMatchObject({ event: 'deleted', auditableId: 7 });
  });
});
