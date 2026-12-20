import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { USER_MODEL_TYPE } from '../access-control/access-control.constants';
import { RolesService } from '../access-control/roles.service';
import { AuditContext } from '../audits/audit-context';
import { AuditsService } from '../audits/audits.service';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';

const BCRYPT_ROUNDS = 10;

/** Fields written to the audit log. Secrets (password, tokens, 2FA) are never included. */
const AUDITED_FIELDS = ['username', 'email', 'displayname', 'userstatus', 'archived', 'avatar', 'organizationId'] as const;
type AuditedField = (typeof AUDITED_FIELDS)[number];

/** Fields a caller may change; the password is hashed here. */
export type UserPatch = Partial<Pick<User, 'username' | 'email' | 'displayname' | 'userstatus' | 'archived' | 'avatar' | 'password'>>;

/** A user instance (so @Exclude on secrets still applies) decorated with its role names. */
export type UserWithRoles = User & { roles: string[] };

export interface UserPage {
  items: UserWithRoles[];
  total: number;
  page: number;
  limit: number;
}

function snapshot(user: User): Record<AuditedField, unknown> {
  return Object.fromEntries(AUDITED_FIELDS.map((f) => [f, user[f]])) as Record<AuditedField, unknown>;
}

/** Escapes LIKE wildcards; pair with ESCAPE '\'. */
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`).toUpperCase()}%`;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
    private readonly audits: AuditsService,
    private readonly roles: RolesService,
  ) {}

  private async assertUnique(patch: { username?: string; email?: string | null }, exceptId?: number): Promise<void> {
    if (patch.username !== undefined) {
      const clash = await this.repo.findOneBy({ username: patch.username });
      if (clash && clash.id !== exceptId) throw new ConflictException('That username is already taken');
    }
    if (patch.email) {
      const clash = await this.repo.findOneBy({ email: patch.email });
      if (clash && clash.id !== exceptId) throw new ConflictException('That email is already in use');
    }
  }

  async create(dto: CreateUserDto, ctx: AuditContext = {}): Promise<User> {
    await this.assertUnique(dto);
    const hashed = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const entity = this.repo.create({
      ...dto,
      userstatus: dto.userstatus ?? 'ACTIVE',
      archived: dto.archived ?? 0,
      password: hashed,
    });
    const saved = await this.repo.save(entity);
    await this.audits.log(ctx, {
      event: 'created',
      auditableType: USER_MODEL_TYPE,
      auditableId: saved.id,
      newValues: snapshot(saved),
    });
    return saved;
  }

  async list(query: ListUsersQueryDto): Promise<UserPage> {
    const qb = this.repo.createQueryBuilder('u');
    if (query.search?.trim()) {
      qb.andWhere(
        `(UPPER(u.username) LIKE :q ESCAPE '\\' OR UPPER(u.displayname) LIKE :q ESCAPE '\\' OR UPPER(u.email) LIKE :q ESCAPE '\\')`,
        { q: likePattern(query.search.trim()) },
      );
    }
    if (query.status) qb.andWhere('u.userstatus = :status', { status: query.status });
    if (query.role) {
      qb.andWhere(
        `u.id IN (SELECT mr."MODEL_ID" FROM "MODEL_HAS_ROLES" mr INNER JOIN "ROLES" r ON r."ID" = mr."ROLE_ID"
          WHERE mr."MODEL_TYPE" = :modelType AND r."NAME" = :role)`,
        { modelType: USER_MODEL_TYPE, role: query.role },
      );
    }
    const sort = query.sort ?? 'id';
    const direction = (query.dir ?? 'asc').toUpperCase() as 'ASC' | 'DESC';
    qb.orderBy(`u.${sort}`, direction);
    if (sort !== 'id') qb.addOrderBy('u.id', 'ASC');
    const [rows, total] = await qb
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    const roleMap = await this.roles.rolesForUsers(rows.map((r) => r.id));
    return {
      items: rows.map((u) => Object.assign(u, { roles: roleMap.get(u.id) ?? [] })),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  findAll(): Promise<User[]> {
    return this.repo.find({ order: { id: 'ASC' } });
  }

  findByUsername(username: string): Promise<User | null> {
    return this.repo.findOneBy({ username });
  }

  async findOne(id: number): Promise<User> {
    const user = await this.repo.findOneBy({ id });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return user;
  }

  async findOneWithRoles(id: number): Promise<UserWithRoles> {
    const user = await this.findOne(id);
    const roles = (await this.roles.rolesForUsers([id])).get(id) ?? [];
    return Object.assign(user, { roles });
  }

  async update(id: number, dto: UserPatch, ctx: AuditContext = {}): Promise<User> {
    const user = await this.findOne(id);
    const deactivating = dto.userstatus === 'INACTIVE' || dto.archived === 1;
    if (deactivating && ctx.userId === id) {
      throw new BadRequestException('You cannot deactivate or archive your own account');
    }
    await this.assertUnique(dto, id);
    const before = snapshot(user);
    const patch: UserPatch = { ...dto };
    if (dto.password !== undefined) {
      patch.password = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    }
    const saved = await this.repo.save(Object.assign(user, patch));

    // A deactivated or archived user must not be able to mint new access tokens. Their current
    // access token still works until it expires (JWT_ACCESS_EXPIRES_IN); this closes the refresh path now.
    if (deactivating) await this.refreshTokens.delete({ userId: id });

    const after = snapshot(saved);
    const changed = AUDITED_FIELDS.filter((f) => before[f] !== after[f]);
    const oldValues = Object.fromEntries(changed.map((f) => [f, before[f]]));
    const newValues: Record<string, unknown> = Object.fromEntries(changed.map((f) => [f, after[f]]));
    if (dto.password !== undefined) newValues.passwordChanged = true;
    if (changed.length > 0 || dto.password !== undefined) {
      await this.audits.log(ctx, {
        event: 'updated',
        auditableType: USER_MODEL_TYPE,
        auditableId: id,
        oldValues,
        newValues,
      });
    }
    return saved;
  }

  async remove(id: number, ctx: AuditContext = {}): Promise<void> {
    const user = await this.findOne(id);
    if (ctx.userId === id) throw new BadRequestException('You cannot delete your own account');
    if (await this.roles.isLastSuperAdmin(id)) {
      throw new ConflictException('The last super-admin cannot be deleted');
    }
    const oldValues = snapshot(user);
    await this.repo.remove(user);
    await this.roles.clearUserAccess(id);
    await this.audits.log(ctx, {
      event: 'deleted',
      auditableType: USER_MODEL_TYPE,
      auditableId: id,
      oldValues,
    });
  }
}
