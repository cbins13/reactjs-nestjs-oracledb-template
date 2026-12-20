import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { USER_MODEL_TYPE } from '../access-control/access-control.constants';
import { AuditContext } from '../audits/audit-context';
import { AuditsService } from '../audits/audits.service';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const BCRYPT_ROUNDS = 10;

/** Fields written to the audit log. Secrets (password, tokens, 2FA) are never included. */
const AUDITED_FIELDS = ['username', 'email', 'displayname', 'userstatus', 'archived', 'organizationId'] as const;
type AuditedField = (typeof AUDITED_FIELDS)[number];

function snapshot(user: User): Record<AuditedField, unknown> {
  return Object.fromEntries(AUDITED_FIELDS.map((f) => [f, user[f]])) as Record<AuditedField, unknown>;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    private readonly audits: AuditsService,
  ) {}

  async create(dto: CreateUserDto, ctx: AuditContext = {}): Promise<User> {
    const hashed = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const entity = this.repo.create({
      ...dto,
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

  async update(id: number, dto: UpdateUserDto, ctx: AuditContext = {}): Promise<User> {
    const user = await this.findOne(id);
    const before = snapshot(user);
    const patch: UpdateUserDto = { ...dto };
    if (dto.password !== undefined) {
      patch.password = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    }
    const saved = await this.repo.save(Object.assign(user, patch));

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
    const oldValues = snapshot(user);
    await this.repo.remove(user);
    await this.audits.log(ctx, {
      event: 'deleted',
      auditableType: USER_MODEL_TYPE,
      auditableId: id,
      oldValues,
    });
  }
}
