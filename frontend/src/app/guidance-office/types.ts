export type StudentSummary = {
  idNumber: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  sex: string | null;
};

export type StudentProfile = StudentSummary & {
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
};

export type TermGrades = {
  term: string;
  earnedUnits: number;
  attemptedUnits: number;
  passPercent: number | null;
  failPercent: number | null;
  drop: number;
  inc: number;
  nc: number;
  nfe: number;
  wp: number;
};

export type StudentComment = {
  term: string;
  categoryCode: number;
  category: string;
  status: string | null;
  username: string | null;
  notes: string | null;
};

export type CommentCategory = { code: number; description: string };

export type ReferralGroup = 'reasons' | 'reasonsGiven' | 'recommendations' | 'bases';

/** What the form sends. The four groups hold category codes. */
export type ReferralInput = Record<ReferralGroup, number[]> & {
  term: string;
  degreeCode: string | null;
  yearLevel: number | null;
  /** YYYY-MM-DD */
  date: string | null;
  referredBy: string | null;
  counselor: string | null;
  academicDifficulty: boolean;
  otherReasons: string | null;
  otherRemarks: string | null;
  prelimSubmitted: boolean;
  prelimPerformance: string | null;
  prelimAbsences: string | null;
  midtermSubmitted: boolean;
  midtermPerformance: string | null;
  midtermAbsences: string | null;
};

export type Referral = ReferralInput & { courseYear: string | null; version: string };
export type ReferralOption = { code: number; description: string; label: string };
export type ReferralOptions = Record<ReferralGroup, ReferralOption[]>;
export type Enrollment = Pick<Referral, 'term' | 'degreeCode' | 'yearLevel' | 'courseYear'>;
export type ReferralData = { referrals: Referral[]; options: ReferralOptions; enrollments: Enrollment[] };

/** 'ALL' selects every school, term or course. */
export type ReportFilters = { startYear: number; endYear: number; school: string; term: string; course: string; breakdownByCourse: boolean };
export type ReportOptions = { schools: string[]; terms: string[]; courses: string[] };
/** `course` is 'ALL' unless the report is broken down by course. */
export type ReportRow = { school: string; course: string; year: string; termDescription: string; reasonForReferral: string; count: number };
