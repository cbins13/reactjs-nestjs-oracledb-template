import '../config/load-env';
import { EntityManager } from 'typeorm';

type Row = Record<string, string | number | Date | null>;
/** Term, course, year level */
type Enrollment = [term: string, degree: string, year: number];
/** Term, subject, CRED_UNIT, then optionally GRD_CD and COMPLETE */
type Grade = [term: string, subject: number, credit: string | null, grade?: string, complete?: string];

const DEGREES = [
  { code: 'ZIT', name: 'BSIT', description: 'Bachelor of Science in Information Technology', college: 'Z' },
  { code: 'ZAC', name: 'BSA', description: 'Bachelor of Science in Accountancy', college: 'Y' },
];

/** Made-up people. ID numbers starting with 9900 mark them as samples. */
const STUDENTS: { student: Row & { IDNO: string }; degree?: string; enrollments?: Enrollment[]; grades?: Grade[]; earlierGrades?: Grade[] }[] = [
  {
    // Compound names, several terms, and every kind of special grade.
    student: { IDNO: '9900001', LAST: 'DELA CRUZ', FIRST: 'JUAN CARLOS', MID: 'REYES', SEX: 'M', CVSTAT: 'S', BDAY: new Date(2005, 1, 14), BRGY: 'SAMPLE BARANGAY', B_ADDR: '1 Sample Street, Baguio City', CELLNO: '09000000001', EMAILADDR: 'juan.sample@example.edu' },
    degree: 'ZIT',
    enrollments: [['20261', 'ZIT', 1], ['20262', 'ZIT', 1], ['20271', 'ZIT', 2]],
    grades: [['20271', 1, '3', '88'], ['20271', 2, 'FAILED', '70'], ['20271', 3, null, 'WP'], ['20271', 4, 'NO CR', 'NC']],
    earlierGrades: [['20261', 1, '3', '85'], ['20261', 2, '(3)', '90'], ['20262', 3, '3', '82'], ['20262', 4, 'NONE', '75', 'INC']],
  },
  {
    // Shifted course, so the latest term has a lower year level than an earlier one.
    student: { IDNO: '9900002', LAST: 'SANTOS', FIRST: 'MARIA', MID: 'LIM', SEX: 'F', CVSTAT: 'S', BDAY: new Date(2004, 6, 30), H_TEL: '000-0002', EMAILADDR: 'maria.sample@example.edu' },
    degree: 'ZAC',
    enrollments: [['20252', 'ZIT', 3], ['20261', 'ZAC', 2], ['20271', 'ZAC', 3]],
    grades: [['20271', 1, '3', '91'], ['20271', 5, '3', '89']],
    earlierGrades: [['20252', 2, 'FAILED', '68'], ['20261', 5, '3', '84']],
  },
  {
    // No units attempted in the latest term, so its percentages are blank.
    student: { IDNO: '9900003', LAST: 'PEÑA', FIRST: 'ANA', MID: null, SEX: 'F', CVSTAT: 'M', BDAY: new Date(2003, 10, 5) },
    degree: 'ZIT',
    enrollments: [['20262', 'ZIT', 4], ['20271', 'ZIT', 4]],
    grades: [['20271', 1, null, 'D'], ['20271', 2, null, 'D']],
    earlierGrades: [['20262', 3, '3', '80'], ['20262', 4, 'NONE', '75', 'NFE']],
  },
  // Enrolled, with no grades yet.
  { student: { IDNO: '9900004', LAST: 'GARCIA', FIRST: 'PAOLO', MID: 'TAN', SEX: 'M', CVSTAT: 'S' }, degree: 'ZAC', enrollments: [['20271', 'ZAC', 1]] },
  // Only a name: no enrollment, grades, or contact details.
  { student: { IDNO: '9900005', LAST: 'BAUTISTA', FIRST: 'SOFIA', MID: 'CRUZ', SEX: 'F' } },
];

interface SampleReferral {
  id: string;
  term: string;
  date: Date;
  referredBy: string;
  counselor: string;
  /** Codes from REF_REASONREF, REF_GIV, REF_RECOMMDREF and REF_BASISREF */
  reasons: number[];
  given: number[];
  recommendations: number[];
  bases: number[];
  other?: string;
  /** Performance, then absences. Leaving a period out means it was not submitted. */
  prelim?: [string, string | null];
  midterm?: [string, string | null];
}

/**
 * Each is for a term the student was enrolled in. Together they cover three academic years, both schools,
 * and more than eight reasons. 9900004 is enrolled without a referral, so there is one to add by hand.
 */
const REFERRALS: SampleReferral[] = [
  { id: '9900001', term: '20261', date: new Date(2025, 7, 18), referredBy: 'Sample Dean', counselor: 'Sample Counselor A', reasons: [3, 14], given: [6], recommendations: [1], bases: [5] },
  { id: '9900001', term: '20262', date: new Date(2026, 0, 19), referredBy: 'Sample Adviser', counselor: 'Sample Counselor A', reasons: [1, 5], given: [1, 2], recommendations: [2, 3], bases: [1], prelim: ['Below passing in one subject', '3 absences'] },
  {
    id: '9900001', term: '20271', date: new Date(2026, 7, 17), referredBy: 'Sample Dean', counselor: 'Sample Counselor B', reasons: [1, 6, 11], given: [1, 5, 8], recommendations: [3, 15], bases: [1, 3, 6],
    other: 'Works part-time in the evenings.', prelim: ['Failing two subjects', '5 absences'], midterm: ['Improved in one subject', null],
  },
  { id: '9900002', term: '20252', date: new Date(2025, 0, 20), referredBy: 'Sample Dean', counselor: 'Sample Counselor A', reasons: [1, 3], given: [1, 7], recommendations: [7], bases: [1, 2] },
  { id: '9900002', term: '20261', date: new Date(2025, 7, 20), referredBy: 'Sample Adviser', counselor: 'Sample Counselor B', reasons: [3, 15], given: [7], recommendations: [1], bases: [5], midterm: ['Passing all subjects', null] },
  { id: '9900002', term: '20271', date: new Date(2026, 7, 19), referredBy: 'Sample Adviser', counselor: 'Sample Counselor B', reasons: [14], given: [5], recommendations: [1], bases: [5] },
  { id: '9900003', term: '20262', date: new Date(2026, 0, 21), referredBy: 'Sample Dean', counselor: 'Sample Counselor A', reasons: [1, 2, 13], given: [3, 4], recommendations: [3], bases: [3, 4] },
  // No reason for referral: it shows on the Referrals page, but Reports leaves it out.
  { id: '9900003', term: '20271', date: new Date(2026, 7, 24), referredBy: 'Sample Adviser', counselor: 'Sample Counselor A', reasons: [], given: [4], recommendations: [], bases: [5] },
];

async function insert(manager: EntityManager, table: string, row: Row) {
  const columns = Object.keys(row);
  const binds = columns.map((_, index) => `:${index + 1}`).join(', ');
  await manager.query(`INSERT INTO "${table}" ("${columns.join('", "')}") VALUES (${binds})`, Object.values(row));
}

/** Returns the code of the row with this description, adding it when neither the description nor the code exists. */
async function lookup(manager: EntityManager, table: string, codeColumn: string, column: string, row: Row): Promise<string | number> {
  const [existing] = await manager.query(
    `SELECT "${codeColumn}" AS CODE FROM "${table}" WHERE "${column}" = :1 OR "${codeColumn}" = :2
     ORDER BY CASE WHEN "${column}" = :3 THEN 0 ELSE 1 END FETCH FIRST 1 ROW ONLY`,
    [row[column], row[codeColumn], row[column]],
  );
  if (existing) return existing.CODE;
  await insert(manager, table, row);
  return row[codeColumn] as string | number;
}

async function seedStudents(manager: EntityManager): Promise<number> {
  const nation = await lookup(manager, 'NATION', 'NATION_CD', 'NATION_DESC', { NATION_CD: 'ZF', NATION_DESC: 'FILIPINO' });
  const religion = await lookup(manager, 'RELIGION', 'REL_CD', 'REL_DESC', { REL_CD: 'ZR', REL_DESC: 'ROMAN CATHOLIC' });
  await lookup(manager, 'CIVIL_STATUS', 'CS_CD', 'CS_DESC', { CS_CD: 'S', CS_DESC: 'SINGLE' });
  await lookup(manager, 'CIVIL_STATUS', 'CS_CD', 'CS_DESC', { CS_CD: 'M', CS_DESC: 'MARRIED' });
  const province = await lookup(manager, 'PROVINCE', 'PRV_CD', 'PROV', { PRV_CD: 990, PROV: 'BENGUET' });
  const city = await lookup(manager, 'CITY_TOWN', 'CT_CD', 'CTY_TWN', { CT_CD: 9900, CTY_TWN: 'BAGUIO CITY', PRV_CD: province });
  const unit = await lookup(manager, 'UNIT', 'UNIT_CD', 'NUM_UNIT', { UNIT_CD: 'Z', CHAR_UNIT: '3', NUM_UNIT: 3 });
  const course = await lookup(manager, 'S_COURSE', 'SC_CD', 'SC_DESC', { SC_CD: 'ZZS', SC_DESC: 'SAMPLE SUBJECT' });
  for (let number = 1; number <= 5; number += 1) {
    await lookup(manager, 'SUBJECT', 'SUBJ_CD', 'SUBJ_CD', { SUBJ_CD: 990000 + number, SC_CD: course, LD_CD: 'ZZZ', UNIT_CD: unit });
  }
  await lookup(manager, 'COLLEGE', 'COLL_CD', 'COLL_SDESC', { COLL_CD: 'Z', COLLEGE: 'Sample School of Computing', COLL_SDESC: 'SAMPLE1' });
  await lookup(manager, 'COLLEGE', 'COLL_CD', 'COLL_SDESC', { COLL_CD: 'Y', COLLEGE: 'Sample School of Business', COLL_SDESC: 'SAMPLE2' });

  const degrees = new Map<string, string | number>();
  const curricula = new Map<string, string | number>();
  for (const [index, { code, name, description, college }] of DEGREES.entries()) {
    const degree = await lookup(manager, 'DEGREE', 'DEG_CD', 'DEGREE', { DEG_CD: code, DEGREE: name, LD_DEG: description, COLL_CD: college });
    degrees.set(code, degree);
    curricula.set(code, await lookup(manager, 'CURIQ', 'CURR_CD', 'CURR_CD', { CURR_CD: 990001 + index, DEG_CD: degree }));
  }

  let added = 0;
  for (const { student, degree, enrollments = [], grades = [], earlierGrades = [] } of STUDENTS) {
    const existing = await manager.query('SELECT 1 FROM "STUDENT" WHERE "IDNO" = :1', [student.IDNO]);
    if (existing.length) continue;
    const details: Row = degree ? { NATION: nation, REL_CD: religion, CT_CD: city, CURR_CD: curricula.get(degree)! } : {};
    await insert(manager, 'STUDENT', { ...student, ...details });
    for (const [term, code, year] of enrollments) {
      await insert(manager, 'DEG_NOW', { IDNO: student.IDNO, TERM: term, DEG_CD: degrees.get(code)!, YEAR: year });
    }
    for (const [table, rows] of [['GRADE', grades], ['PACAD', earlierGrades]] as const) {
      for (const [term, subject, credit, grade = null, complete = null] of rows) {
        await insert(manager, table, { IDNO: student.IDNO, TERM: term, SUBJ_CD: 990000 + subject, CRED_UNIT: credit, GRD_CD: grade, COMPLETE: complete });
      }
    }
    added += 1;
  }
  return added;
}

/** Adds each sample referral unless that student already has one for the term, or is no longer enrolled in it. */
async function seedReferrals(manager: EntityManager): Promise<number> {
  const [{ LISTS: lists }] = await manager.query(
    `SELECT (SELECT COUNT(DISTINCT RFF_CD) FROM REF_REASONREF) || '/' || (SELECT COUNT(DISTINCT GIV_CD) FROM REF_GIV)
       || '/' || (SELECT COUNT(DISTINCT REC_CD) FROM REF_RECOMMDREF) || '/' || (SELECT COUNT(DISTINCT BAS_CD) FROM REF_BASISREF) AS LISTS FROM DUAL`,
  );
  if (lists.split('/').includes('0')) throw new Error('The dropdown lists are empty. Run "npm run seed:guidance" first.');

  let added = 0;
  for (const { id, term, date, referredBy, counselor, other = null, prelim, midterm, ...codes } of REFERRALS) {
    const existing = await manager.query('SELECT 1 FROM "REFERAL" WHERE "IDNO" = :1 AND "TERM" = :2', [id, term]);
    const [enrollment] = await manager.query(
      `SELECT e.DEG_CD, e.YEAR, d.DEGREE FROM "DEG_NOW" e JOIN "DEGREE" d ON d.DEG_CD = e.DEG_CD
       WHERE e.IDNO = :1 AND e.TERM = :2 FETCH FIRST 1 ROW ONLY`,
      [id, term],
    );
    if (existing.length || !enrollment) continue;

    const key = { IDNO: id, TERM: term };
    await insert(manager, 'REFERAL', { ...key, REF_BY: referredBy, COUNSELOR: counselor, REFDATE: date, DEG_CD: enrollment.DEG_CD, YEAR: enrollment.YEAR });
    await insert(manager, 'REF_REASON', { ...key, ACAD_DIFF: Number(codes.given.includes(1)), OTHER: other });
    await insert(manager, 'REF_OTHERREMARKS', {
      ...key, PRELIM1: prelim?.[0] ?? null, PRELIM2: prelim?.[1] ?? null, MIDTERM1: midterm?.[0] ?? null, MIDTERM2: midterm?.[1] ?? null,
    });
    // This table stores the ID number as a number.
    await insert(manager, 'REF_OTHERREMARKS_SUBMIT', { IDNO: Number(id), TERM: term, PRELIM: Number(Boolean(prelim)), MIDTERM: Number(Boolean(midterm)) });
    for (const code of codes.reasons) await insert(manager, 'REF_REF', { ...key, RFF_CD: code });
    for (const code of codes.given) await insert(manager, 'REF_REASON_G', { ...key, GIV_CD: code });
    for (const code of codes.bases) await insert(manager, 'REF_BASIS', { ...key, BAS_CD: code });
    for (const code of codes.recommendations) {
      await insert(manager, 'REF_RECOMMEND', { ...key, REC_CD: code, REMARKS: `${enrollment.DEGREE} ${enrollment.YEAR}` });
    }
    added += 1;
  }
  return added;
}

/**
 * npm run seed:guidance-students. Run seed:guidance first, because referrals use its dropdown lists. Safe to run again:
 * anything that already exists is left alone.
 * It ignores the GUIDANCE_SCHEMA settings on purpose, so it can never write to the university's tables.
 */
async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Sample students are not for production.');

  const { AppDataSource } = await import('../config/data-source');
  AppDataSource.setOptions({ logger: 'simple-console', logging: false });
  await AppDataSource.initialize();
  try {
    const [students, referrals] = await AppDataSource.transaction(async (manager) => [await seedStudents(manager), await seedReferrals(manager)]);
    console.log(`Sample students: added ${students} of ${STUDENTS.length}`);
    console.log(`Sample referrals: added ${referrals} of ${REFERRALS.length}`);
  } finally {
    await AppDataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Sample student seeding failed.');
  process.exitCode = 1;
});
