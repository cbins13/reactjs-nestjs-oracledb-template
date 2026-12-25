import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AuditContext } from '../audits/audit-context';
import { AuditsService } from '../audits/audits.service';
import { CreateCommentDto, UpdateCommentDto } from './guidance-comments.dto';
import { GuidanceDatabase } from './guidance-database';
import { guidanceTable as table } from './guidance-tables';

/** COMENT holds every department's categories; this is the Guidance Office. */
const DEPARTMENT = 61;
const NOTES_BYTES = 1500;
const USERNAME_BYTES = 30;
const AUDIT_TYPE = 'StudentComment';

export interface StudentComment {
  term: string;
  categoryCode: number;
  category: string;
  status: string | null;
  /** Who added the comment. Edits do not change it; they are in the audit log. */
  username: string | null;
  notes: string | null;
}

export interface CommentCategory {
  code: number;
  description: string;
  canEnrol: string | null;
  fg: string | null;
  ef: string | null;
  gs: string | null;
}

function cleanNotes(notes: string | null | undefined): string | null {
  const text = notes?.trim() || null;
  if (text && Buffer.byteLength(text) > NOTES_BYTES) {
    throw new BadRequestException(`The comments are too long. The limit is ${NOTES_BYTES} characters, and accented letters count as two.`);
  }
  return text;
}

/** Runs a write and turns a duplicate key into a message people can act on. */
async function write(statement: Promise<unknown>): Promise<void> {
  try {
    await statement;
  } catch (error) {
    if (error instanceof Error && error.message.includes('ORA-00001')) {
      throw new ConflictException('This student already has a comment in that category for that term.');
    }
    throw error;
  }
}

@Injectable()
export class GuidanceCommentsService {
  constructor(
    private readonly db: GuidanceDatabase,
    private readonly audits: AuditsService,
  ) {}

  async list(id: string): Promise<{ comments: StudentComment[]; categories: CommentCategory[] }> {
    const [comments, categories] = await Promise.all([
      this.db.query(
        `SELECT c.TERM AS "term", c.COMM_CD AS "categoryCode", k.COMM_DESC AS "category",
           c.COMM_ADD AS "status", c.USERNAME AS "username", c.ADD_COMM AS "notes"
         FROM ${table('STUD_COM')} c
         JOIN ${table('COMENT')} k ON k.COMM_CD = c.COMM_CD
         WHERE c.IDNO = :1 AND k.DEPT_CD = ${DEPARTMENT}
         ORDER BY c.TERM DESC, k.COMM_DESC, c.COMM_CD`,
        [id],
      ),
      this.db.query(
        `SELECT COMM_CD AS "code", COMM_DESC AS "description", CAN_ENROL AS "canEnrol", FG AS "fg", EF AS "ef", GS AS "gs"
         FROM ${table('COMENT')} WHERE DEPT_CD = ${DEPARTMENT} ORDER BY COMM_DESC, COMM_CD`,
      ),
    ]);
    return { comments, categories };
  }

  async create(input: CreateCommentDto, username: string, ctx: AuditContext): Promise<{ success: true }> {
    const notes = cleanNotes(input.notes);
    if (Buffer.byteLength(username) > USERNAME_BYTES) {
      throw new BadRequestException(`Your username is longer than the ${USERNAME_BYTES} characters a comment can store.`);
    }
    await this.db.run(async (manager) => {
      const [student] = await manager.query(`SELECT 1 FROM ${table('STUDENT')} WHERE IDNO = :1`, [input.id]);
      if (!student) throw new NotFoundException('Student not found.');
      await this.assertCategory(manager, input.categoryCode);
      await write(
        manager.query(
          `INSERT INTO ${table('STUD_COM')} (IDNO, TERM, COMM_CD, USERNAME, ADD_COMM) VALUES (:1, :2, :3, :4, :5)`,
          [input.id, input.term, input.categoryCode, username, notes],
        ),
      );
    });
    await this.audit(ctx, 'created', input);
    return { success: true };
  }

  async update(input: UpdateCommentDto, ctx: AuditContext): Promise<{ success: true }> {
    const notes = cleanNotes(input.notes);
    const key = [input.id, input.originalTerm, input.originalCategoryCode];
    await this.db.run(async (manager) => {
      const [current] = await manager.query(
        `SELECT COMM_ADD FROM ${table('STUD_COM')} WHERE IDNO = :1 AND TERM = :2 AND COMM_CD = :3
           AND COMM_CD IN (SELECT COMM_CD FROM ${table('COMENT')} WHERE DEPT_CD = ${DEPARTMENT})
         FOR UPDATE`,
        key,
      );
      if (!current) throw new NotFoundException('That comment no longer exists. It may have been changed by someone else.');
      await this.assertCategory(manager, input.categoryCode);
      const status = input.status === undefined ? current.COMM_ADD : input.status || null;
      await write(
        manager.query(
          `UPDATE ${table('STUD_COM')} SET TERM = :1, COMM_CD = :2, COMM_ADD = :3, ADD_COMM = :4
           WHERE IDNO = :5 AND TERM = :6 AND COMM_CD = :7`,
          [input.term, input.categoryCode, status, notes, ...key],
        ),
      );
    });
    await this.audit(ctx, 'updated', input);
    return { success: true };
  }

  private async assertCategory(manager: EntityManager, code: number): Promise<void> {
    const [category] = await manager.query(
      `SELECT 1 FROM ${table('COMENT')} WHERE COMM_CD = :1 AND DEPT_CD = ${DEPARTMENT}`,
      [code],
    );
    if (!category) throw new BadRequestException('Choose a Guidance Office category.');
  }

  /** People with audits.view may not have guidance access, so the category and text stay out of the log. */
  private audit(ctx: AuditContext, event: string, { id, term }: CreateCommentDto): Promise<void> {
    return this.audits.log(ctx, { event, auditableType: AUDIT_TYPE, auditableId: `${id}/${term}`, tags: 'guidance' });
  }
}
