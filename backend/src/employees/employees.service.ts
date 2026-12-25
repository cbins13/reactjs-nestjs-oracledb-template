import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AuditContext } from '../audits/audit-context';
import { AuditsService } from '../audits/audits.service';
import { assertAllFound, type BulkDeleteResult } from '../common/bulk-delete';
import { TransactionService } from '../database/transaction.service';
import { User } from '../users/entities/user.entity';
import { CreateEmployeeDto, ListEmployeesQueryDto, UpdateEmployeeDto } from './employee.dto';
import { Employee } from './employee.entity';

const AUDIT_TYPE = 'Employee';
/** Fields copied to the audit log, which anyone with audits.view can read. Leave sensitive fields out. */
const AUDITED_FIELDS = ['employeeNo', 'name', 'department', 'status', 'hiredOn'] as const;

export interface EmployeePage {
  items: Employee[];
  total: number;
  page: number;
  limit: number;
}

function snapshot(employee: Employee): Record<string, unknown> {
  return Object.fromEntries(AUDITED_FIELDS.map((f) => [f, employee[f]]));
}

/** Escapes LIKE wildcards; pair with ESCAPE '\'. */
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`).toUpperCase()}%`;
}

@Injectable()
export class EmployeesService {
  constructor(
    @InjectRepository(Employee) private readonly repo: Repository<Employee>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly audits: AuditsService,
    private readonly tx: TransactionService,
  ) {}

  /** The signed-in person's organization. Every query below is limited to it. */
  private async organizationOf(ctx: AuditContext): Promise<string> {
    const user = ctx.userId ? await this.users.findOneBy({ id: ctx.userId }) : null;
    if (!user) throw new ForbiddenException('No organization for this user');
    return user.organizationId;
  }

  private async assertNumberFree(organizationId: string, employeeNo: string, exceptId?: number): Promise<void> {
    const clash = await this.repo.findOneBy({ organizationId, employeeNo });
    if (clash && clash.id !== exceptId) throw new ConflictException('That employee number is already in use');
  }

  async list(query: ListEmployeesQueryDto, ctx: AuditContext): Promise<EmployeePage> {
    const organizationId = await this.organizationOf(ctx);
    const qb = this.repo.createQueryBuilder('e').where('e.organizationId = :organizationId', { organizationId });
    if (query.search?.trim()) {
      qb.andWhere(`(UPPER(e.name) LIKE :q ESCAPE '\\' OR UPPER(e.employeeNo) LIKE :q ESCAPE '\\')`, {
        q: likePattern(query.search.trim()),
      });
    }
    if (query.status) qb.andWhere('e.status = :status', { status: query.status });

    const sort = query.sort ?? 'id';
    qb.orderBy(`e.${sort}`, query.dir === 'desc' ? 'DESC' : 'ASC');
    if (sort !== 'id') qb.addOrderBy('e.id', 'ASC');

    const [items, total] = await qb
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return { items, total, page: query.page, limit: query.limit };
  }

  async findOne(id: number, ctx: AuditContext): Promise<Employee> {
    const organizationId = await this.organizationOf(ctx);
    const employee = await this.repo.findOneBy({ id, organizationId });
    if (!employee) throw new NotFoundException(`Employee #${id} not found`);
    return employee;
  }

  async create(dto: CreateEmployeeDto, ctx: AuditContext): Promise<Employee> {
    const organizationId = await this.organizationOf(ctx);
    await this.assertNumberFree(organizationId, dto.employeeNo);
    const saved = await this.repo.save(this.repo.create({ ...dto, organizationId }));
    await this.audits.log(ctx, {
      event: 'created',
      auditableType: AUDIT_TYPE,
      auditableId: saved.id,
      newValues: snapshot(saved),
    });
    return saved;
  }

  async update(id: number, dto: UpdateEmployeeDto, ctx: AuditContext): Promise<Employee> {
    const employee = await this.findOne(id, ctx);
    if (dto.employeeNo !== undefined) await this.assertNumberFree(employee.organizationId, dto.employeeNo, id);

    const before = snapshot(employee);
    const saved = await this.repo.save(Object.assign(employee, dto));
    const after = snapshot(saved);
    const changed = AUDITED_FIELDS.filter((f) => before[f] !== after[f]);
    if (changed.length > 0) {
      await this.audits.log(ctx, {
        event: 'updated',
        auditableType: AUDIT_TYPE,
        auditableId: id,
        oldValues: Object.fromEntries(changed.map((f) => [f, before[f]])),
        newValues: Object.fromEntries(changed.map((f) => [f, after[f]])),
      });
    }
    return saved;
  }

  async remove(id: number, ctx: AuditContext): Promise<void> {
    const employee = await this.findOne(id, ctx);
    const oldValues = snapshot(employee);
    await this.repo.remove(employee);
    await this.audits.log(ctx, { event: 'deleted', auditableType: AUDIT_TYPE, auditableId: id, oldValues });
  }

  /** Deletes every employee given, or none of them. */
  async removeMany(ids: number[], ctx: AuditContext): Promise<BulkDeleteResult> {
    const organizationId = await this.organizationOf(ctx);
    const deleted = await this.tx.run(async (manager) => {
      const where = { id: In(ids), organizationId };
      const employees = await manager.find(Employee, { where, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' } });
      assertAllFound(ids.length, employees.length, 'employees');
      await manager.delete(Employee, where);
      return employees;
    });
    // After the commit, so a delete that was rolled back is never logged.
    for (const employee of deleted) {
      await this.audits.log(ctx, { event: 'deleted', auditableType: AUDIT_TYPE, auditableId: employee.id, oldValues: snapshot(employee) });
    }
    return { deleted: deleted.length };
  }
}
