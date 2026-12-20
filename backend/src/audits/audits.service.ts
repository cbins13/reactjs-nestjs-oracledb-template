import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, FindOptionsOrder, FindOptionsWhere, In, LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { USER_MODEL_TYPE } from '../access-control/access-control.constants';
import { AuditContext } from './audit-context';
import { ListAuditsQueryDto } from './dto/list-audits-query.dto';
import { Audit } from './entities/audit.entity';

/** An audit row as returned by the API: JSON columns are parsed. */
export type AuditView = Omit<Audit, 'oldValues' | 'newValues'> & {
  oldValues: unknown;
  newValues: unknown;
  /** Who made the change, when that user still exists. */
  actor: { id: number; username: string; displayname: string } | null;
};

export interface AuditFacets {
  events: string[];
  auditableTypes: string[];
  tags: string[];
}

export interface AuditPage {
  items: AuditView[];
  total: number;
  page: number;
  limit: number;
}

function parseJson(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export interface AuditInput {
  event: string;
  auditableType: string;
  auditableId: string | number;
  userType?: string;
  userId?: number;
  oldValues?: unknown;
  newValues?: unknown;
  url?: string;
  ipAddress?: string;
  userAgent?: string;
  tags?: string;
}

@Injectable()
export class AuditsService {
  private readonly logger = new Logger(AuditsService.name);

  constructor(
    @InjectRepository(Audit) private readonly repo: Repository<Audit>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  record(input: AuditInput): Promise<Audit> {
    const json = (v: unknown) => (v === undefined ? null : JSON.stringify(v));
    return this.repo.save(
      this.repo.create({
        event: input.event,
        auditableType: input.auditableType,
        auditableId: String(input.auditableId),
        userType: input.userType ?? null,
        userId: input.userId ?? null,
        oldValues: json(input.oldValues),
        newValues: json(input.newValues),
        url: input.url ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        tags: input.tags ?? null,
      }),
    );
  }

  /**
   * Records an event on behalf of the request in `ctx`. An audit failure is logged and
   * swallowed so it never breaks the action being audited.
   */
  async log(ctx: AuditContext, input: Omit<AuditInput, 'userId' | 'userType' | 'ipAddress' | 'userAgent' | 'url'> & { actorId?: number }): Promise<void> {
    const { actorId, ...rest } = input;
    const userId = actorId ?? ctx.userId;
    try {
      await this.record({
        ...rest,
        userType: userId === undefined ? undefined : USER_MODEL_TYPE,
        userId,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
        url: ctx.url,
      });
    } catch (error) {
      this.logger.error(`Could not record audit "${input.event}"`, error instanceof Error ? error.stack : String(error));
    }
  }

  /** Requested sort, with newest-first as the tie-break (and the default). */
  private order(query: ListAuditsQueryDto): FindOptionsOrder<Audit> {
    const sort = query.sort ?? 'id';
    const dir = (query.dir ?? 'desc').toUpperCase() as 'ASC' | 'DESC';
    return sort === 'id' ? { id: dir } : { [sort]: dir, id: 'DESC' };
  }

  async list(query: ListAuditsQueryDto): Promise<AuditPage> {
    const where: FindOptionsWhere<Audit> = Object.fromEntries(
      Object.entries({
        auditableType: query.auditableType,
        auditableId: query.auditableId,
        userId: query.userId,
        event: query.event,
        tags: query.tags,
      }).filter(([, v]) => v !== undefined),
    );
    const from = query.from ? new Date(query.from) : undefined;
    const to = query.to ? new Date(query.to) : undefined;
    if (from && to) where.createdon = Between(from, to);
    else if (from) where.createdon = MoreThanOrEqual(from);
    else if (to) where.createdon = LessThanOrEqual(to);

    const [rows, total] = await this.repo.findAndCount({
      where,
      order: this.order(query),
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    const actorIds = [...new Set(rows.map((r) => r.userId).filter((id): id is number => id !== null))];
    const actors = actorIds.length
      ? await this.users.find({ where: { id: In(actorIds) }, select: { id: true, username: true, displayname: true } })
      : [];
    const byId = new Map(actors.map((u) => [u.id, { id: u.id, username: u.username, displayname: u.displayname }]));
    return {
      items: rows.map((r) => ({
        ...r,
        oldValues: parseJson(r.oldValues),
        newValues: parseJson(r.newValues),
        actor: r.userId === null ? null : (byId.get(r.userId) ?? null),
      })),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  /** Distinct values for the filter dropdowns. */
  async facets(): Promise<AuditFacets> {
    const distinct = async (column: 'event' | 'auditableType' | 'tags'): Promise<string[]> => {
      const rows = await this.repo
        .createQueryBuilder('a')
        .select(`a.${column}`, 'value')
        .distinct(true)
        .where(`a.${column} IS NOT NULL`)
        .orderBy(`a.${column}`, 'ASC')
        .getRawMany<{ value: string }>();
      return rows.map((r) => r.value);
    };
    const [events, auditableTypes, tags] = await Promise.all([
      distinct('event'),
      distinct('auditableType'),
      distinct('tags'),
    ]);
    return { events, auditableTypes, tags };
  }

  /** History of one record, newest first. */
  forRecord(auditableType: string, auditableId: string | number): Promise<Audit[]> {
    return this.repo.find({
      where: { auditableType, auditableId: String(auditableId) },
      order: { id: 'DESC' },
    });
  }
}
