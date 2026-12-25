import { BadRequestException, Injectable } from '@nestjs/common';
import { GuidanceReportDto } from './guidance-reports.dto';
import { GuidanceDatabase } from './guidance-database';
import { guidanceTable as table } from './guidance-tables';

const ALL = 'ALL';

export interface GuidanceReportRow {
  school: string;
  /** ALL unless the report is broken down by course */
  course: string;
  /** Academic year, for example 2025-2026 */
  year: string;
  termDescription: string;
  reasonForReferral: string;
  count: number;
}

export interface GuidanceReportOptions {
  schools: string[];
  terms: string[];
  courses: string[];
}

/**
 * One row for each reason of each referral that can be reported: it needs a reason, a five-digit term,
 * and an enrollment in the same course and term that leads to a school. Several matches count several
 * times, as in the original report, so these are not numbers of students.
 */
function reportRows(): string {
  return `SELECT TRIM(c.COLL_SDESC) AS SCHOOL, TRIM(d.DEGREE) AS COURSE, SUBSTR(TRIM(r.TERM), 1, 4) AS END_YEAR,
      CASE SUBSTR(TRIM(r.TERM), 5) WHEN '1' THEN 'First Semester' WHEN '2' THEN 'Second Semester' WHEN '3' THEN 'Short Term' ELSE 'Unknown Term' END AS TERM_NAME,
      TRIM(q.RFF_DESC) AS REASON
    FROM ${table('REFERAL')} r
    JOIN ${table('REF_REF')} s ON s.IDNO = r.IDNO AND s.TERM = r.TERM
    JOIN ${table('REF_REASONREF')} q ON q.RFF_CD = s.RFF_CD
    JOIN ${table('DEG_NOW')} e ON e.IDNO = r.IDNO AND e.TERM = r.TERM AND e.DEG_CD = r.DEG_CD
    JOIN ${table('DEGREE')} d ON d.DEG_CD = e.DEG_CD
    JOIN ${table('COLLEGE')} c ON c.COLL_CD = d.COLL_CD
    WHERE REGEXP_LIKE(TRIM(r.TERM), '^[0-9]{5}$') AND TRIM(q.RFF_DESC) IS NOT NULL AND TRIM(q.RFF_SDESC) IS NOT NULL
      AND TRIM(d.DEGREE) IS NOT NULL AND TRIM(c.COLL_SDESC) IS NOT NULL`;
}

/** The chosen value, or null for ALL. */
function chosen(value: string | null | undefined): string | null {
  const text = value?.trim() || ALL;
  return text.toUpperCase() === ALL ? null : text;
}

@Injectable()
export class GuidanceReportsService {
  constructor(private readonly db: GuidanceDatabase) {}

  /** Only values that some reportable referral has, so every choice can return something. */
  async options(): Promise<GuidanceReportOptions> {
    const rows = await this.db.query(
      `SELECT DISTINCT SCHOOL AS "school", TERM_NAME AS "term", COURSE AS "course" FROM (${reportRows()})`,
    );
    const values = (key: string) => [...new Set<string>(rows.map((row: Record<string, string>) => row[key]))].sort((a, b) => a.localeCompare(b));
    return { schools: values('school'), terms: values('term'), courses: values('course') };
  }

  async generate(input: GuidanceReportDto): Promise<{ rows: GuidanceReportRow[] }> {
    if (input.startYear >= input.endYear) throw new BadRequestException('The start year must be before the end year.');
    const byCourse = input.breakdownByCourse === true;

    // Four-digit years sort correctly as text, so no stored term has to be converted to a number.
    const binds: string[] = [String(input.startYear), String(input.endYear)];
    const conditions = ['END_YEAR > :1', 'END_YEAR <= :2'];
    const filter = (column: string, value: string | null) => {
      if (value === null) return;
      binds.push(value);
      conditions.push(`${column} = :${binds.length}`);
    };
    filter('SCHOOL', chosen(input.school));
    filter('TERM_NAME', chosen(input.term));
    if (byCourse) filter('COURSE', chosen(input.course));

    const groups = ['END_YEAR', 'SCHOOL', ...(byCourse ? ['COURSE'] : []), 'TERM_NAME', 'REASON'].join(', ');
    const rows = await this.db.query(
      `SELECT SCHOOL AS "school", ${byCourse ? 'COURSE' : `'${ALL}'`} AS "course", END_YEAR AS "endYear",
         TERM_NAME AS "termDescription", REASON AS "reasonForReferral", COUNT(*) AS "count"
       FROM (${reportRows()}) WHERE ${conditions.join(' AND ')}
       GROUP BY ${groups} ORDER BY ${groups}`,
      binds,
    );
    return {
      rows: rows.map(({ endYear, count, ...row }: Record<string, any>) => ({ ...row, year: `${Number(endYear) - 1}-${endYear}`, count: Number(count) })),
    };
  }
}
