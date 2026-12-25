const SEMESTERS: Record<string, string> = { 1: 'First Semester', 2: 'Second Semester', 3: 'Short Term' };

/** 20261 is the First Semester of academic year 2025-2026. Any other format is returned as it is. */
export function termLabel(term: string): string {
  const match = /^(\d{4})(\d)$/.exec(term.trim());
  if (!match) return term;
  const year = Number(match[1]);
  return `${SEMESTERS[match[2]] ?? 'Unknown Term'}, ${year - 1}-${year}`;
}
