import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { AuditContext } from '../audits/audit-context';
import { AuditsService } from '../audits/audits.service';
import { assertAllFound, type BulkDeleteResult } from '../common/bulk-delete';
import { TransactionService } from '../database/transaction.service';
import { User } from '../users/entities/user.entity';
import {
  GUARD_NAME,
  PROTECTED_ROLES,
  ROLE_AUDIT_TYPE,
  SUPER_ADMIN_ROLE,
  USER_MODEL_TYPE,
} from './access-control.constants';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';
import { ModelHasPermission } from './entities/model-has-permission.entity';
import { ModelHasRole } from './entities/model-has-role.entity';
import { Permission } from './entities/permission.entity';
import { RoleHasPermission } from './entities/role-has-permission.entity';
import { Role } from './entities/role.entity';

export interface RoleView {
  id: number;
  name: string;
  permissions: string[];
  userCount: number;
  /** Seeded roles cannot be renamed or deleted. */
  protected: boolean;
  /** The permissions of super-admin are fixed. */
  locked: boolean;
  createdon: Date;
  updatedon: Date;
}

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role) private readonly roles: Repository<Role>,
    @InjectRepository(Permission) private readonly permissions: Repository<Permission>,
    @InjectRepository(RoleHasPermission) private readonly rolePermissions: Repository<RoleHasPermission>,
    @InjectRepository(ModelHasRole) private readonly modelRoles: Repository<ModelHasRole>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly audits: AuditsService,
    private readonly tx: TransactionService,
  ) {}

  listPermissions(): Promise<Permission[]> {
    return this.permissions.find({ where: { guardName: GUARD_NAME }, order: { name: 'ASC' } });
  }

  private toView(role: Role, permissions: string[], userCount: number): RoleView {
    return {
      id: role.id,
      name: role.name,
      permissions: [...permissions].sort(),
      userCount,
      protected: PROTECTED_ROLES.includes(role.name),
      locked: role.name === SUPER_ADMIN_ROLE,
      createdon: role.createdon,
      updatedon: role.updatedon,
    };
  }

  async list(): Promise<RoleView[]> {
    const [roles, grants, assignments] = await Promise.all([
      this.roles.find({ where: { guardName: GUARD_NAME }, order: { name: 'ASC' } }),
      this.rolePermissions.find({ relations: { permission: true } }),
      this.modelRoles.find({ where: { modelType: USER_MODEL_TYPE } }),
    ]);
    return roles.map((role) =>
      this.toView(
        role,
        grants.filter((g) => g.roleId === role.id).map((g) => g.permission.name),
        assignments.filter((a) => a.roleId === role.id).length,
      ),
    );
  }

  private async load(id: number): Promise<Role> {
    const role = await this.roles.findOneBy({ id, guardName: GUARD_NAME });
    if (!role) throw new NotFoundException(`Role #${id} not found`);
    return role;
  }

  async findOne(id: number): Promise<RoleView> {
    const role = await this.load(id);
    const [grants, userCount] = await Promise.all([
      this.rolePermissions.find({ where: { roleId: id }, relations: { permission: true } }),
      this.modelRoles.count({ where: { roleId: id, modelType: USER_MODEL_TYPE } }),
    ]);
    return this.toView(role, grants.map((g) => g.permission.name), userCount);
  }

  private async resolvePermissions(names: string[]): Promise<Permission[]> {
    if (!names.length) return [];
    const found = await this.permissions.find({ where: { name: In(names), guardName: GUARD_NAME } });
    const missing = names.filter((n) => !found.some((p) => p.name === n));
    if (missing.length) throw new BadRequestException(`Unknown permission: ${missing.join(', ')}`);
    return found;
  }

  private async assertNameFree(name: string, exceptId?: number): Promise<void> {
    const existing = await this.roles.findOneBy({ name, guardName: GUARD_NAME });
    if (existing && existing.id !== exceptId) throw new ConflictException(`A role named "${name}" already exists`);
  }

  async create(dto: CreateRoleDto, ctx: AuditContext = {}): Promise<RoleView> {
    await this.assertNameFree(dto.name);
    const permissions = await this.resolvePermissions(dto.permissions ?? []);
    const id = await this.tx.run(async (manager) => {
      const role = await manager.save(manager.create(Role, { name: dto.name, guardName: GUARD_NAME }));
      if (permissions.length) {
        await manager.insert(
          RoleHasPermission,
          permissions.map((p) => ({ roleId: role.id, permissionId: p.id })),
        );
      }
      return role.id;
    });
    await this.audits.log(ctx, {
      event: 'created',
      auditableType: ROLE_AUDIT_TYPE,
      auditableId: id,
      newValues: { name: dto.name, permissions: permissions.map((p) => p.name).sort() },
    });
    return this.findOne(id);
  }

  async update(id: number, dto: UpdateRoleDto, ctx: AuditContext = {}): Promise<RoleView> {
    const before = await this.findOne(id);
    const renaming = dto.name !== undefined && dto.name !== before.name;
    if (renaming && before.protected) throw new BadRequestException(`The "${before.name}" role cannot be renamed`);
    if (dto.permissions !== undefined && before.locked) {
      throw new BadRequestException(`The permissions of "${before.name}" cannot be changed`);
    }
    if (renaming) await this.assertNameFree(dto.name!, id);
    const permissions = dto.permissions === undefined ? undefined : await this.resolvePermissions(dto.permissions);

    await this.tx.run(async (manager) => {
      if (renaming) await manager.update(Role, { id }, { name: dto.name });
      if (permissions) {
        await manager.delete(RoleHasPermission, { roleId: id });
        if (permissions.length) {
          await manager.insert(
            RoleHasPermission,
            permissions.map((p) => ({ roleId: id, permissionId: p.id })),
          );
        }
      }
      // Touch UPDATEDON even when only the permissions changed.
      await manager.update(Role, { id }, { updatedon: new Date() });
    });

    const after = await this.findOne(id);
    const oldValues: Record<string, unknown> = {};
    const newValues: Record<string, unknown> = {};
    if (before.name !== after.name) {
      oldValues.name = before.name;
      newValues.name = after.name;
    }
    if (before.permissions.join() !== after.permissions.join()) {
      oldValues.permissions = before.permissions;
      newValues.permissions = after.permissions;
    }
    if (Object.keys(newValues).length) {
      await this.audits.log(ctx, { event: 'updated', auditableType: ROLE_AUDIT_TYPE, auditableId: id, oldValues, newValues });
    }
    return after;
  }

  async remove(id: number, ctx: AuditContext = {}): Promise<void> {
    const role = await this.findOne(id);
    if (role.protected) throw new BadRequestException(`The "${role.name}" role cannot be deleted`);
    if (role.userCount > 0) {
      throw new ConflictException(`"${role.name}" is assigned to ${role.userCount} user(s); unassign it first`);
    }
    await this.roles.delete({ id });
    await this.audits.log(ctx, {
      event: 'deleted',
      auditableType: ROLE_AUDIT_TYPE,
      auditableId: id,
      oldValues: { name: role.name, permissions: role.permissions },
    });
  }

  /** Deletes every role given, or none of them. */
  async removeMany(ids: number[], ctx: AuditContext = {}): Promise<BulkDeleteResult> {
    const deleted = await this.tx.run(async (manager) => {
      const roles = await manager.find(Role, { where: { id: In(ids), guardName: GUARD_NAME }, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' } });
      assertAllFound(ids.length, roles.length, 'roles');
      const names = (list: Role[]) => list.map((r) => `"${r.name}"`).join(', ');

      const builtIn = roles.filter((r) => PROTECTED_ROLES.includes(r.name));
      if (builtIn.length) throw new BadRequestException(`Nothing was deleted, because built-in roles cannot be deleted: ${names(builtIn)}.`);
      const held = await manager.find(ModelHasRole, { where: { roleId: In(ids), modelType: USER_MODEL_TYPE } });
      const assigned = roles.filter((r) => held.some((h) => h.roleId === r.id));
      if (assigned.length) throw new ConflictException(`Nothing was deleted, because these roles are assigned to users: ${names(assigned)}.`);

      const grants = await manager.find(RoleHasPermission, { where: { roleId: In(ids) }, relations: { permission: true } });
      await manager.delete(Role, { id: In(ids) });
      return roles.map((r) => ({
        id: r.id,
        oldValues: { name: r.name, permissions: grants.filter((g) => g.roleId === r.id).map((g) => g.permission.name).sort() },
      }));
    });
    for (const { id, oldValues } of deleted) {
      await this.audits.log(ctx, { event: 'deleted', auditableType: ROLE_AUDIT_TYPE, auditableId: id, oldValues });
    }
    return { deleted: deleted.length };
  }

  // ── Role assignment ────────────────────────────────────────

  /** Role names per user id, for decorating list responses. */
  async rolesForUsers(userIds: number[]): Promise<Map<number, string[]>> {
    const result = new Map<number, string[]>(userIds.map((id) => [id, []]));
    if (!userIds.length) return result;
    const rows = await this.modelRoles.find({
      where: { modelType: USER_MODEL_TYPE, modelId: In(userIds) },
      relations: { role: true },
    });
    for (const row of rows) result.get(row.modelId)?.push(row.role.name);
    for (const names of result.values()) names.sort();
    return result;
  }

  async userRoles(userId: number): Promise<Role[]> {
    const rows = await this.modelRoles.find({
      where: { modelType: USER_MODEL_TYPE, modelId: userId },
      relations: { role: true },
    });
    return rows.map((r) => r.role).sort((a, b) => a.name.localeCompare(b.name));
  }

  /** How many users hold super-admin, optionally ignoring one user. */
  private async superAdminCount(exceptUserId?: number): Promise<number> {
    const holders = await this.modelRoles.find({
      where: { modelType: USER_MODEL_TYPE, role: { name: SUPER_ADMIN_ROLE, guardName: GUARD_NAME } },
    });
    return holders.filter((h) => h.modelId !== exceptUserId).length;
  }

  /** True when the user is the only remaining super-admin. */
  async isLastSuperAdmin(userId: number): Promise<boolean> {
    const mine = (await this.userRoles(userId)).some((r) => r.name === SUPER_ADMIN_ROLE);
    return mine && (await this.superAdminCount(userId)) === 0;
  }

  async setUserRoles(userId: number, roleIds: number[], ctx: AuditContext = {}): Promise<Role[]> {
    if (!(await this.users.existsBy({ id: userId }))) throw new NotFoundException(`User #${userId} not found`);
    const wanted = roleIds.length ? await this.roles.find({ where: { id: In(roleIds), guardName: GUARD_NAME } }) : [];
    if (wanted.length !== roleIds.length) throw new BadRequestException('One or more roles do not exist');

    const current = await this.userRoles(userId);
    const keepsSuperAdmin = wanted.some((r) => r.name === SUPER_ADMIN_ROLE);
    if (current.some((r) => r.name === SUPER_ADMIN_ROLE) && !keepsSuperAdmin && (await this.isLastSuperAdmin(userId))) {
      throw new ConflictException('At least one user must keep the super-admin role');
    }

    await this.tx.run(async (manager) => {
      await manager.delete(ModelHasRole, { modelType: USER_MODEL_TYPE, modelId: userId });
      if (wanted.length) {
        await manager.insert(
          ModelHasRole,
          wanted.map((r) => ({ roleId: r.id, modelType: USER_MODEL_TYPE, modelId: userId })),
        );
      }
    });

    const oldNames = current.map((r) => r.name).sort();
    const newNames = wanted.map((r) => r.name).sort();
    if (oldNames.join() !== newNames.join()) {
      await this.audits.log(ctx, {
        event: 'roles_updated',
        auditableType: USER_MODEL_TYPE,
        auditableId: userId,
        oldValues: { roles: oldNames },
        newValues: { roles: newNames },
      });
    }
    return wanted.sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Whether deleting these users together would leave no super-admin. Checking them one at a time would
   * miss a request that holds all of the remaining ones. Locks the role, so two requests cannot both pass.
   */
  async wouldRemoveLastSuperAdmin(manager: EntityManager, userIds: number[]): Promise<boolean> {
    // Not findOne: it limits the rows, and Oracle refuses that together with FOR UPDATE (ORA-02014).
    const [role] = await manager.find(Role, { where: { name: SUPER_ADMIN_ROLE, guardName: GUARD_NAME }, lock: { mode: 'pessimistic_write' } });
    if (!role) return false;
    const holders = await manager.find(ModelHasRole, { where: { roleId: role.id, modelType: USER_MODEL_TYPE } });
    return holders.length > 0 && holders.every((h) => userIds.includes(h.modelId));
  }

  /** Removes role and direct-permission assignments of deleted users (the pivots have no FK to USERS). */
  async clearUserAccess(manager: EntityManager, userIds: number[]): Promise<void> {
    await manager.delete(ModelHasRole, { modelType: USER_MODEL_TYPE, modelId: In(userIds) });
    await manager.delete(ModelHasPermission, { modelType: USER_MODEL_TYPE, modelId: In(userIds) });
  }
}
