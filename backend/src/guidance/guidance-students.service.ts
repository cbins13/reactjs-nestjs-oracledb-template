import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SearchStudentsDto } from './guidance-students.dto';
import { GuidanceDatabase } from './guidance-database';
import { guidanceTable as table } from './guidance-tables';

export const SEARCH_LIMIT = 50;

export interface StudentSummary {
  idNumber: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  sex: string | null;
}

export interface StudentSearchResult {
  students: StudentSummary[];
  /** More students matched than were returned. */
  truncated: boolean;
}

export interface StudentProfile extends StudentSummary {
  /** YYYY-MM-DD */
  birthday: string | null;
  nationality: string | null;
  civilStatus: string | null;
  religion: string | null;
  course: string | null;
  yearLevel: number | null;
  latestTerm: string | null;
  baguioAddress: string | null;
  homeAddress: string | null;
  homeTelephone: string | null;
  email: string | null;
  cellphone: string | null;
}

/** Unit totals for one term. The last five are units, not numbers of subjects. */
export interface TermGrades {
  term: string;
  earnedUnits: number;
  attemptedUnits: number;
  /** Null when no units were attempted, because there is nothing to pass or fail. */
  passPercent: number | null;
  failPercent: number | null;
  drop: number;
  inc: number;
  nc: number;
  nfe: number;
  wp: number;
}

const STUDENT_COLUMNS = `s.IDNO AS "idNumber", s.LAST AS "lastName", s.FIRST AS "firstName", s.MID AS "middleName", s.SEX AS "sex"`;

/** Builds the WHERE clause for a search. The binds are positional, so each use of a value adds one. */
export function searchCondition({ searchType, searchInput }: SearchStudentsDto): { where: string; binds: string[] } {
  const binds: string[] = [];
  const startsWith = (expression: string, value: string) => {
    binds.push(`${value}%`);
    return `UPPER(${expression}) LIKE :${binds.length}`;
  };

  if (searchType === 'number') {
    const id = searchInput.trim();
    if (!/^\d{1,7}$/.test(id)) throw new BadRequestException('Enter an ID number of up to 7 digits.');
    binds.push(`${id}%`);
    return { where: 's.IDNO LIKE :1', binds };
  }

  // Only name characters pass, so the LIKE wildcards % and _ can never reach the query.
  const name = searchInput.replace(/,/g, ' ').trim().replace(/\s+/g, ' ').toUpperCase();
  if (name.length < 2 || !/^[\p{L}\p{M} .'’-]+$/u.test(name)) {
    throw new BadRequestException('Enter at least 2 letters of the student’s name.');
  }

  // Whole-name matches also cover compound names such as "Dela Cruz, Juan Carlos".
  const matches = [
    startsWith(`s.LAST || ' ' || s.FIRST || ' ' || s.MID`, name),
    startsWith(`s.FIRST || ' ' || s.LAST`, name),
    startsWith(`s.FIRST || ' ' || s.MID || ' ' || s.LAST`, name),
  ];
  const parts = name.split(' ');
  const patterns: Record<number, string[][]> = {
    1: [['MID']],
    2: [['FIRST', 'LAST'], ['LAST', 'FIRST']],
    3: [['FIRST', 'MID', 'LAST'], ['LAST', 'FIRST', 'MID']],
  };
  for (const columns of patterns[parts.length] ?? []) {
    matches.push(`(${columns.map((column, index) => startsWith(`s.${column}`, parts[index])).join(' AND ')})`);
  }
  return { where: `(${matches.join(' OR ')})`, binds };
}

/**
 * One grade source, totalled per term with the university's rules. CRED_UNIT is text: "(3)" is 3
 * earned and attempted units, a number is earned units, and the other values earn nothing.
 */
function gradeTotals(source: 'GRADE' | 'PACAD', bind: string): string {
  return `
    SELECT g.TERM,
      NVL(SUM(CASE WHEN g.CRED_UNIT = '(3)' THEN 3
        WHEN REGEXP_LIKE(TRIM(g.CRED_UNIT), '^([0-9]+([.][0-9]*)?|[.][0-9]+)$') THEN TO_NUMBER(TRIM(g.CRED_UNIT))
        ELSE 0 END), 0) AS EARNED,
      NVL(SUM(CASE WHEN g.CRED_UNIT = '(3)' THEN 3
        WHEN g.CRED_UNIT IS NULL
          OR g.CRED_UNIT IN ('(1.5)', 'NONE', 'PASSED', 'EXEMPTED', 'AUDITOR', 'YEARLY') THEN 0
        ELSE u.NUM_UNIT END), 0) AS ATTEMPTED,
      NVL(SUM(CASE WHEN g.GRD_CD = 'D' THEN u.NUM_UNIT END), 0) AS DROPPED,
      NVL(SUM(CASE WHEN g.COMPLETE = 'INC' THEN u.NUM_UNIT END), 0) AS INC,
      NVL(SUM(CASE WHEN g.GRD_CD = 'NC' THEN u.NUM_UNIT END), 0) AS NC,
      NVL(SUM(CASE WHEN g.COMPLETE = 'NFE' THEN u.NUM_UNIT END), 0) AS NFE,
      NVL(SUM(CASE WHEN g.GRD_CD = 'WP' THEN u.NUM_UNIT END), 0) AS WP
    FROM ${table(source)} g
    JOIN ${table('SUBJECT')} sb ON sb.SUBJ_CD = g.SUBJ_CD
    JOIN ${table('S_COURSE')} sc ON sc.SC_CD = sb.SC_CD
    JOIN ${table('UNIT')} u ON u.UNIT_CD = sb.UNIT_CD
    WHERE g.IDNO = ${bind} AND g.GRD_CD <> 'UD' AND sc.SC_DESC NOT LIKE 'NSTP%'
    GROUP BY g.TERM`;
}

@Injectable()
export class GuidanceStudentsService {
  constructor(private readonly db: GuidanceDatabase) {}

  async search(input: SearchStudentsDto): Promise<StudentSearchResult> {
    const { where, binds } = searchCondition(input);
    const rows: StudentSummary[] = await this.db.query(
      `SELECT ${STUDENT_COLUMNS} FROM ${table('STUDENT')} s
       WHERE s.IDNO IS NOT NULL AND ${where}
       ORDER BY s.LAST, s.FIRST, s.MID, s.IDNO
       FETCH FIRST ${SEARCH_LIMIT + 1} ROWS ONLY`,
      binds,
    );
    return { students: rows.slice(0, SEARCH_LIMIT), truncated: rows.length > SEARCH_LIMIT };
  }

  async profile(id: string): Promise<StudentProfile> {
    // The course comes from the student's curriculum, or else from the latest enrollment.
    const [row] = await this.db.query(
      `SELECT ${STUDENT_COLUMNS},
         TO_CHAR(s.BDAY, 'YYYY-MM-DD') AS "birthday",
         n.NATION_DESC AS "nationality",
         cs.CS_DESC AS "civilStatus",
         r.REL_DESC AS "religion",
         NVL(cd.LD_DEG, ed.LD_DEG) AS "course",
         e.YEAR AS "yearLevel",
         e.TERM AS "latestTerm",
         s.B_ADDR AS "baguioAddress",
         s.STREET AS "street", s.BRGY AS "barangay", ct.CTY_TWN AS "city", p.PROV AS "province",
         s.H_TEL AS "homeTelephone",
         s.EMAILADDR AS "email",
         s.CELLNO AS "cellphone"
       FROM ${table('STUDENT')} s
       LEFT JOIN ${table('NATION')} n ON n.NATION_CD = s.NATION
       LEFT JOIN ${table('CIVIL_STATUS')} cs ON cs.CS_CD = s.CVSTAT
       LEFT JOIN ${table('RELIGION')} r ON r.REL_CD = s.REL_CD
       LEFT JOIN ${table('CITY_TOWN')} ct ON ct.CT_CD = s.CT_CD
       LEFT JOIN ${table('PROVINCE')} p ON p.PRV_CD = ct.PRV_CD
       LEFT JOIN ${table('CURIQ')} cq ON cq.CURR_CD = s.CURR_CD
       LEFT JOIN ${table('DEGREE')} cd ON cd.DEG_CD = cq.DEG_CD
       LEFT JOIN (
         SELECT IDNO, DEG_CD, YEAR, TERM FROM ${table('DEG_NOW')}
         WHERE IDNO = :1 ORDER BY TERM DESC, YEAR DESC, DEG_CD FETCH FIRST 1 ROW ONLY
       ) e ON e.IDNO = s.IDNO
       LEFT JOIN ${table('DEGREE')} ed ON ed.DEG_CD = e.DEG_CD
       WHERE s.IDNO = :2`,
      [id, id],
    );
    if (!row) throw new NotFoundException('Student not found.');
    const { street, barangay, city, province, ...profile } = row;
    const homeAddress = [street, barangay, city, province].map((part) => part?.trim()).filter(Boolean).join(', ');
    return { ...profile, homeAddress: homeAddress || null };
  }

  async gradeHistory(id: string): Promise<TermGrades[]> {
    // UNION, not UNION ALL: identical totals in both sources are one row, as in the original report.
    return this.db.query(
      `SELECT TERM AS "term", EARNED AS "earnedUnits", ATTEMPTED AS "attemptedUnits",
         ROUND(EARNED / NULLIF(ATTEMPTED, 0) * 100, 2) AS "passPercent",
         ROUND(100 - EARNED / NULLIF(ATTEMPTED, 0) * 100, 2) AS "failPercent",
         DROPPED AS "drop", INC AS "inc", NC AS "nc", NFE AS "nfe", WP AS "wp"
       FROM (${gradeTotals('GRADE', ':1')}
         UNION${gradeTotals('PACAD', ':2')})
       ORDER BY TERM DESC`,
      [id, id],
    );
  }
}
