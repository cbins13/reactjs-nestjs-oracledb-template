import 'reflect-metadata';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ModelHasRole } from './entities/model-has-role.entity';
import { RoleHasPermission } from './entities/role-has-permission.entity';
import { Role } from './entities/role.entity';
import { RolesService } from './roles.service';

const ROLES = [{ id: 1, name: 'super-admin' }, { id: 4, name: 'auditor' }, { id: 5, name: 'clerk' }, { id: 6, name: 'nurse' }];

/** `holders` maps a role ID to the users who have it. */
function setup(holders: Record<number, number[]> = {}) {
  const manager = {
    find: jest.fn((entity: unknown, { where }: { where: { id?: { value: number[] }; name?: string; roleId?: number | { value: number[] } } }) => {
      if (entity === Role) return Promise.resolve(ROLES.filter((r) => (where.name ? r.name === where.name : where.id!.value.includes(r.id))));
      const roleIds = typeof where.roleId === 'number' ? [where.roleId] : where.roleId!.value;
      if (entity === ModelHasRole) return Promise.resolve(roleIds.flatMap((roleId) => (holders[roleId] ?? []).map((modelId) => ({ roleId, modelId }))));
      if (entity === RoleHasPermission) return Promise.resolve(roleIds.map((roleId) => ({ roleId, permission: { name: `p${roleId}` } })));
      throw new Error('Unexpected entity');
    }),
    delete: jest.fn().mockResolvedValue({}),
  };
  const audits = { log: jest.fn().mockResolvedValue(undefined) };
  const tx = { run: (work: (m: unknown) => unknown) => work(manager) };
  const unused = {} as never;
  return { service: new RolesService(unused, unused, unused, unused, unused, audits as never, tx as never), manager, audits };
}

describe('RolesService.removeMany', () => {
  it('deletes the roles and audits each one with its permissions', async () => {
    const { service, manager, audits } = setup();
    await expect(service.removeMany([4, 5], { userId: 1 })).resolves.toEqual({ deleted: 2 });
    expect(manager.delete).toHaveBeenCalledTimes(1);
    expect(audits.log.mock.calls.map(([, entry]) => entry.oldValues)).toEqual([
      { name: 'auditor', permissions: ['p4'] }, { name: 'clerk', permissions: ['p5'] },
    ]);
  });

  it.each([
    ['a built-in role', [1, 4], BadRequestException, '"super-admin"'],
    ['an assigned role', [4, 6], ConflictException, '"nurse"'],
    ['a missing role', [4, 99], NotFoundException, '1 of the selected roles'],
  ])('deletes nothing, and says why, when the selection has %s', async (_label, ids, type, text) => {
    const { service, manager, audits } = setup({ 6: [20] });
    const result = service.removeMany(ids, {});
    await expect(result).rejects.toThrow(type);
    await expect(result).rejects.toThrow(text);
    expect(manager.delete).not.toHaveBeenCalled();
    expect(audits.log).not.toHaveBeenCalled();
  });
});

describe('RolesService.wouldRemoveLastSuperAdmin', () => {
  it.each([
    ['both of the remaining two', [20, 21], true],
    ['one of two', [20], false],
    ['no super-admin', [30], false],
  ])('checks the users together: %s', async (_label, ids, expected) => {
    const { service, manager } = setup({ 1: [20, 21] });
    await expect(service.wouldRemoveLastSuperAdmin(manager as never, ids)).resolves.toBe(expected);
  });
});
