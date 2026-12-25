import { createHash } from 'crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AuditContext } from '../audits/audit-context';
import { AuditsService } from '../audits/audits.service';
import type { BulkDeleteResult } from '../common/bulk-delete';
import { BulkDeleteReferralsDto, CreateReferralDto, DeleteReferralDto, UpdateReferralDto } from './guidance-referrals.dto';
import { GuidanceDatabase } from './guidance-database';
import { guidanceTable as table, type GuidanceTable } from './guidance-tables';

const AUDIT_TYPE = 'StudentReferral';
const TIME_ZONE = 'Asia/Manila';

/** Where each group of selected codes is stored, and the list its codes come from. */
const SELECTIONS = {
  reasons: { table: 'REF_REF', code: 'RFF_CD', list: 'REF_REASONREF', description: 'RFF_DESC', label: 'RFF_VSDESC' },
  reasonsGiven: { table: 'REF_REASON_G', code: 'GIV_CD', list: 'REF_GIV', description: 'GIV_DESC', label: 'GIVVSDESC' },
  recommendations: { table: 'REF_RECOMMEND', code: 'REC_CD', list: 'REF_RECOMMDREF', description: 'REC_DESC', label: 'REC_VSDESC' },
  bases: { table: 'REF_BASIS', code: 'BAS_CD', list: 'REF_BASISREF', description: 'BAS_DESC', label: 'BAS_VSDESC' },
} as const satisfies Record<string, { table: GuidanceTable; code: string; list: GuidanceTable; description: string; label: string }>;

type Group = keyof typeof SELECTIONS;
const GROUPS = Object.keys(SELECTIONS) as Group[];

export interface ReferralOption {
  code: number;
  description: string;
  /** The short form shown in lists */
  label: string;
}

/** A course, year level and term the student was enrolled in, which a referral can be for. */
export interface Enrollment {
  term: string;
  degreeCode: string;
  yearLevel: number;
  courseYear: string;
}

export interface Referral extends Record<Group, number[]> {
  term: string;
  /** YYYY-MM-DD */
  date: string | null;
  degreeCode: string | null;
  yearLevel: number | null;
  courseYear: string | null;
  referredBy: string | null;
  counselor: string | null;
  /** REFERAL.REFREMARKS */
  otherRemarks: string | null;
  academicDifficulty: boolean;
  otherReasons: string | null;
  prelimSubmitted: boolean;
  prelimPerformance: string | null;
  prelimAbsences: string | null;
  midtermSubmitted: boolean;
  midtermPerformance: string | null;
  midtermAbsences: string | null;
  /** Changes whenever the stored referral does. Send it back to edit or delete. */
  version: string;
}

interface StoredReferral {
  referral: Referral;
  /** REF_REASON.GIV_CD, from before several reasons could be given. Kept on edit. */
  oldReasonGiven: number | null;
  /** REF_RECOMMEND.REMARKS by recommendation code */
  recommendationRemarks: Map<number, string | null>;
}

type Queryable = Pick<EntityManager, 'query'>;

function courseYear(degree: string | null, year: number | null): string | null {
  return [degree, year].filter((part) => part !== null).join(' ') || null;
}

function cleanText(value: string | null | undefined, bytes: number, name: string): string | null {
  const text = value?.trim() || null;
  if (text && Buffer.byteLength(text) > bytes) {
    throw new BadRequestException(`${name} is too long. The limit is ${bytes} characters, and accented letters count as two.`);
  }
  return text;
}

function assertDate(date: string): void {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new BadRequestException('Enter a valid referral date.');
  }
  // en-CA formats as YYYY-MM-DD, which sorts as text.
  if (date > new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date())) {
    throw new BadRequestException('The referral date cannot be in the future.');
  }
}

function cleanDetails(input: CreateReferralDto) {
  return {
    referredBy: cleanText(input.referredBy, 30, 'Referred by'),
    counselor: cleanText(input.counselor, 30, 'Counselor'),
    otherReasons: cleanText(input.otherReasons, 1000, 'The other reasons text'),
    otherRemarks: cleanText(input.otherRemarks, 2000, 'The remarks text'),
    prelimPerformance: cleanText(input.prelimPerformance, 150, 'The prelim academic performance text'),
    prelimAbsences: cleanText(input.prelimAbsences, 150, 'The prelim absences text'),
    midtermPerformance: cleanText(input.midtermPerformance, 150, 'The midterm academic performance text'),
    midtermAbsences: cleanText(input.midtermAbsences, 150, 'The midterm absences text'),
  };
}

/** Runs a header write and turns a duplicate key into a message people can act on. */
async function writeHeader(statement: Promise<unknown>): Promise<void> {
  try {
    await statement;
  } catch (error) {
    if (error instanceof Error && error.message.includes('ORA-00001')) {
      throw new ConflictException('This student already has a referral for that term.');
    }
    throw error;
  }
}

@Injectable()
export class GuidanceReferralsService {
  constructor(
    private readonly db: GuidanceDatabase,
    private readonly audits: AuditsService,
  ) {}

  async list(id: string): Promise<{ referrals: Referral[]; options: Record<Group, ReferralOption[]>; enrollments: Enrollment[] }> {
    const [stored, options, enrollments] = await Promise.all([
      this.load(this.db, id),
      this.options(this.db),
      this.enrollments(this.db, id),
    ]);
    return { referrals: stored.map(({ referral }) => referral), options, enrollments };
  }

  async create(input: CreateReferralDto, ctx: AuditContext): Promise<{ success: true }> {
    const details = cleanDetails(input);
    await this.db.run(async (manager) => {
      const course = await this.validate(manager, input);
      await writeHeader(
        manager.query(
          `INSERT INTO ${table('REFERAL')} (IDNO, TERM, REF_BY, COUNSELOR, REFDATE, DEG_CD, YEAR, REFREMARKS)
           VALUES (:1, :2, :3, :4, TO_DATE(:5, 'YYYY-MM-DD'), :6, :7, :8)`,
          [input.id, input.term, details.referredBy, details.counselor, input.date, input.degreeCode, input.yearLevel, details.otherRemarks],
        ),
      );
      await this.replaceDetails(manager, input, details, course);
    });
    await this.audit(ctx, 'created', input.id, input.term);
    return { success: true };
  }

  async update(input: UpdateReferralDto, ctx: AuditContext): Promise<{ success: true }> {
    const details = cleanDetails(input);
    await this.db.run(async (manager) => {
      const stored = await this.lock(manager, input.id, input.originalTerm, input.version);
      const course = await this.validate(manager, input, stored.referral);
      await writeHeader(
        manager.query(
          `UPDATE ${table('REFERAL')} SET TERM = :1, REF_BY = :2, COUNSELOR = :3, REFDATE = TO_DATE(:4, 'YYYY-MM-DD'), DEG_CD = :5, YEAR = :6, REFREMARKS = :7
           WHERE IDNO = :8 AND TERM = :9`,
          [input.term, details.referredBy, details.counselor, input.date ?? null, input.degreeCode ?? null, input.yearLevel ?? null, details.otherRemarks, input.id, input.originalTerm],
        ),
      );
      if (input.term !== input.originalTerm) await this.deleteDetails(manager, input.id, input.originalTerm);
      await this.replaceDetails(manager, input, details, course, stored);
    });
    await this.audit(ctx, 'updated', input.id, input.term, input.originalTerm);
    return { success: true };
  }

  async remove({ id, term, version }: DeleteReferralDto, ctx: AuditContext): Promise<{ success: true }> {
    await this.db.run(async (manager) => {
      await this.lock(manager, id, term, version);
      await this.deleteReferral(manager, id, term);
    });
    await this.audit(ctx, 'deleted', id, term);
    return { success: true };
  }

  /** Deletes every referral given, or none of them. */
  async removeMany({ id, referrals }: BulkDeleteReferralsDto, ctx: AuditContext): Promise<BulkDeleteResult> {
    // One fixed order, so two requests for the same referrals wait for each other instead of deadlocking.
    const ordered = [...referrals].sort((a, b) => a.term.localeCompare(b.term));
    await this.db.run(async (manager) => {
      for (const { term, version } of ordered) {
        try {
          await this.lock(manager, id, term, version);
        } catch (error) {
          if (error instanceof NotFoundException) throw new NotFoundException(`Nothing was deleted, because the ${term} referral no longer exists.`);
          if (error instanceof ConflictException) throw new ConflictException(`Nothing was deleted, because someone else changed the ${term} referral.`);
          throw error;
        }
        await this.deleteReferral(manager, id, term);
      }
    });
    for (const { term } of ordered) await this.audit(ctx, 'deleted', id, term);
    return { deleted: ordered.length };
  }

  private async deleteReferral(manager: EntityManager, id: string, term: string): Promise<void> {
    await this.deleteDetails(manager, id, term);
    await manager.query(`DELETE FROM ${table('REFERAL')} WHERE IDNO = :1 AND TERM = :2`, [id, term]);
  }

  /** Locks the header, which every write goes through, then checks that the user saw the current referral. */
  private async lock(manager: EntityManager, id: string, term: string, version: string): Promise<StoredReferral> {
    const [header] = await manager.query(`SELECT TERM FROM ${table('REFERAL')} WHERE IDNO = :1 AND TERM = :2 FOR UPDATE`, [id, term]);
    const stored = header && (await this.load(manager, id)).find(({ referral }) => referral.term === term);
    if (!stored) throw new NotFoundException('That referral no longer exists. It may have been changed by someone else.');
    if (stored.referral.version !== version) {
      throw new ConflictException('Someone else changed this referral after you opened it. Close this form to see the current one.');
    }
    return stored;
  }

  /**
   * Checks the parts that depend on stored data and returns the course and year label.
   * What the referral already has stays valid, because enrollments and category lists change over time.
   */
  private async validate(manager: EntityManager, input: CreateReferralDto, current?: Referral): Promise<string | null> {
    if (input.date) {
      if (input.date !== current?.date) assertDate(input.date);
    } else if (!current || current.date) {
      throw new BadRequestException('Enter the referral date.');
    }

    const matches = (option: { term: string; degreeCode: string | null; yearLevel: number | null }) =>
      option.term === input.term && option.degreeCode === (input.degreeCode ?? null) && option.yearLevel === (input.yearLevel ?? null);
    const enrollment = current && matches(current) ? current : (await this.enrollments(manager, input.id)).find(matches);
    if (!enrollment) throw new BadRequestException('Choose a course, year and term the student was enrolled in.');

    const options = await this.options(manager);
    for (const group of GROUPS) {
      const allowed = new Set([...options[group].map(({ code }) => code), ...(current?.[group] ?? [])]);
      if (!input[group].every((code) => allowed.has(code))) {
        throw new BadRequestException('One of the selected options is no longer available. Reload the page and try again.');
      }
    }
    return enrollment.courseYear;
  }

  /**
   * Writes every row that belongs to the header. Clearing the term first also removes rows left
   * behind by an incomplete save or delete in the older system, which would otherwise join this referral.
   */
  private async replaceDetails(
    manager: EntityManager, input: CreateReferralDto, details: ReturnType<typeof cleanDetails>, course: string | null, stored?: StoredReferral,
  ): Promise<void> {
    const { id, term } = input;
    await this.deleteDetails(manager, id, term);
    await manager.query(`INSERT INTO ${table('REF_REASON')} (IDNO, TERM, ACAD_DIFF, GIV_CD, OTHER) VALUES (:1, :2, :3, :4, :5)`, [
      id, term, Number(input.academicDifficulty), stored?.oldReasonGiven ?? null, details.otherReasons,
    ]);
    await manager.query(
      `INSERT INTO ${table('REF_OTHERREMARKS')} (IDNO, TERM, PRELIM1, PRELIM2, MIDTERM1, MIDTERM2) VALUES (:1, :2, :3, :4, :5, :6)`,
      [id, term, details.prelimPerformance, details.prelimAbsences, details.midtermPerformance, details.midtermAbsences],
    );
    await manager.query(`INSERT INTO ${table('REF_OTHERREMARKS_SUBMIT')} (IDNO, TERM, PRELIM, MIDTERM) VALUES (:1, :2, :3, :4)`, [
      Number(id), term, Number(input.prelimSubmitted), Number(input.midtermSubmitted),
    ]);

    for (const group of GROUPS) {
      const { table: name, code: column } = SELECTIONS[group];
      for (const code of new Set(input[group])) {
        if (group === 'recommendations') {
          // REMARKS normally repeats the course and year. Anything else was written on purpose, so keep it.
          const remarks = stored?.recommendationRemarks.get(code);
          const keep = remarks && remarks !== stored?.referral.courseYear;
          await manager.query(`INSERT INTO ${table(name)} (IDNO, TERM, ${column}, REMARKS) VALUES (:1, :2, :3, :4)`, [id, term, code, keep ? remarks : course]);
        } else {
          await manager.query(`INSERT INTO ${table(name)} (IDNO, TERM, ${column}) VALUES (:1, :2, :3)`, [id, term, code]);
        }
      }
    }
  }

  private async deleteDetails(manager: EntityManager, id: string, term: string): Promise<void> {
    for (const name of ['REF_REASON', 'REF_OTHERREMARKS', ...GROUPS.map((group) => SELECTIONS[group].table)] as const) {
      await manager.query(`DELETE FROM ${table(name)} WHERE IDNO = :1 AND TERM = :2`, [id, term]);
    }
    // This table stores the ID number as a number.
    await manager.query(`DELETE FROM ${table('REF_OTHERREMARKS_SUBMIT')} WHERE IDNO = :1 AND TERM = :2`, [Number(id), term]);
  }

  private async load(db: Queryable, id: string): Promise<StoredReferral[]> {
    // The detail tables have no working key, so MAX keeps a stray duplicate from repeating the referral.
    const headers = await db.query(
      `SELECT r.TERM AS "term", TO_CHAR(r.REFDATE, 'YYYY-MM-DD') AS "date", r.DEG_CD AS "degreeCode", r.YEAR AS "yearLevel",
         NVL(d.DEGREE, r.DEG_CD) AS "degree", r.REF_BY AS "referredBy", r.COUNSELOR AS "counselor", r.REFREMARKS AS "otherRemarks",
         m.ACAD_DIFF AS "academicDifficulty", m.OTHER AS "otherReasons", m.GIV_CD AS "oldReasonGiven",
         n.PRELIM1 AS "prelimPerformance", n.PRELIM2 AS "prelimAbsences", n.MIDTERM1 AS "midtermPerformance", n.MIDTERM2 AS "midtermAbsences",
         f.PRELIM AS "prelimSubmitted", f.MIDTERM AS "midtermSubmitted"
       FROM ${table('REFERAL')} r
       LEFT JOIN ${table('DEGREE')} d ON d.DEG_CD = r.DEG_CD
       LEFT JOIN (SELECT TERM, MAX(ACAD_DIFF) AS ACAD_DIFF, MAX(OTHER) AS OTHER, MAX(GIV_CD) AS GIV_CD
         FROM ${table('REF_REASON')} WHERE IDNO = :1 GROUP BY TERM) m ON m.TERM = r.TERM
       LEFT JOIN (SELECT TERM, MAX(PRELIM1) AS PRELIM1, MAX(PRELIM2) AS PRELIM2, MAX(MIDTERM1) AS MIDTERM1, MAX(MIDTERM2) AS MIDTERM2
         FROM ${table('REF_OTHERREMARKS')} WHERE IDNO = :2 GROUP BY TERM) n ON n.TERM = r.TERM
       LEFT JOIN (SELECT TERM, MAX(PRELIM) AS PRELIM, MAX(MIDTERM) AS MIDTERM
         FROM ${table('REF_OTHERREMARKS_SUBMIT')} WHERE IDNO = :3 GROUP BY TERM) f ON f.TERM = r.TERM
       WHERE r.IDNO = :4 ORDER BY r.TERM DESC`,
      [id, id, Number(id), id],
    );
    const selected: { group: Group; term: string; code: number; remarks: string | null }[] = await db.query(
      `${GROUPS.map((group, index) => {
        const { table: name, code } = SELECTIONS[group];
        const remarks = group === 'recommendations' ? 'REMARKS' : 'CAST(NULL AS VARCHAR2(50))';
        return `SELECT '${group}' AS "group", TERM AS "term", ${code} AS "code", ${remarks} AS "remarks"
          FROM ${table(name)} WHERE IDNO = :${index + 1} AND ${code} IS NOT NULL`;
      }).join(' UNION ALL ')} ORDER BY "code", "remarks"`,
      GROUPS.map(() => id),
    );

    return headers.map(({ oldReasonGiven, degree, ...header }: Record<string, any>) => {
      const rows = selected.filter(({ term }) => term === header.term);
      const codes = (group: Group) => [...new Set(rows.filter((row) => row.group === group).map(({ code }) => code))];
      const recommendationRemarks = new Map(rows.filter(({ group }) => group === 'recommendations').map(({ code, remarks }) => [code, remarks]));
      const referral = {
        ...header,
        courseYear: courseYear(degree, header.yearLevel),
        academicDifficulty: Boolean(header.academicDifficulty),
        prelimSubmitted: Boolean(header.prelimSubmitted),
        midtermSubmitted: Boolean(header.midtermSubmitted),
        reasons: codes('reasons'),
        reasonsGiven: codes('reasonsGiven'),
        recommendations: codes('recommendations'),
        bases: codes('bases'),
      };
      const version = createHash('sha256').update(JSON.stringify([referral, oldReasonGiven, [...recommendationRemarks]])).digest('hex');
      return { referral: { ...referral, version } as Referral, oldReasonGiven, recommendationRemarks };
    });
  }

  private async options(db: Queryable): Promise<Record<Group, ReferralOption[]>> {
    const rows: (ReferralOption & { group: Group })[] = await db.query(
      `${GROUPS.map((group) => {
        const { list, code, description, label } = SELECTIONS[group];
        return `SELECT '${group}' AS "group", ${code} AS "code", MAX(NVL(${description}, ${label})) AS "description",
          MAX(NVL(${label}, ${description})) AS "label" FROM ${table(list)} WHERE ${code} IS NOT NULL GROUP BY ${code}`;
      }).join(' UNION ALL ')} ORDER BY "code"`,
    );
    const options: Record<Group, ReferralOption[]> = { reasons: [], reasonsGiven: [], recommendations: [], bases: [] };
    for (const { group, code, description, label } of rows) {
      options[group].push({ code, description: description ?? `Code ${code}`, label: label ?? `Code ${code}` });
    }
    return options;
  }

  private async enrollments(db: Queryable, id: string): Promise<Enrollment[]> {
    const rows = await db.query(
      `SELECT e.TERM AS "term", e.DEG_CD AS "degreeCode", e.YEAR AS "yearLevel", NVL(d.DEGREE, e.DEG_CD) AS "degree"
       FROM ${table('DEG_NOW')} e LEFT JOIN ${table('DEGREE')} d ON d.DEG_CD = e.DEG_CD
       WHERE e.IDNO = :1 ORDER BY e.TERM DESC, e.YEAR DESC, e.DEG_CD`,
      [id],
    );
    return rows.map(({ degree, ...row }: Record<string, any>) => ({ ...row, courseYear: courseYear(degree, row.yearLevel) }));
  }

  /** People with audits.view may not have guidance access, so only the student, term and action are logged. */
  private audit(ctx: AuditContext, event: string, id: string, term: string, originalTerm = term): Promise<void> {
    return this.audits.log(ctx, {
      event, auditableType: AUDIT_TYPE, auditableId: `${id}/${term}`, tags: 'guidance',
      ...(originalTerm !== term ? { oldValues: { term: originalTerm }, newValues: { term } } : {}),
    });
  }
}
