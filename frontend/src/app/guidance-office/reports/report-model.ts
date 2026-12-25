import type { ReportRow } from '../types';

export const DIMENSIONS = {
  reason: { label: 'Reason', plural: 'reasons', field: 'reasonForReferral' },
  term: { label: 'Term', plural: 'terms', field: 'termDescription' },
  school: { label: 'School', plural: 'schools', field: 'school' },
  course: { label: 'Course', plural: 'courses', field: 'course' },
} as const;
export type Dimension = keyof typeof DIMENSIONS;

/** How many categories the chart shows before the reader asks for the rest. */
export const TOP_CATEGORIES = 10;

export type Category = { name: string; counts: number[]; total: number };
/** `counts` and `totals` follow the order of `years`. */
export type Breakdown = { years: string[]; totals: number[]; total: number; categories: Category[] };

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const byName = (a: Category, b: Category) => a.name.localeCompare(b.name);

/** Every academic year from the first to the last with data, so that a year without referrals shows as a gap. */
function academicYears(rows: ReportRow[]): string[] {
  const starts = rows.map(({ year }) => Number(year.slice(0, 4)));
  const first = starts.reduce((low, year) => Math.min(low, year), Infinity);
  const last = starts.reduce((high, year) => Math.max(high, year), -Infinity);
  return rows.length ? Array.from({ length: last - first + 1 }, (_, index) => `${first + index}-${first + index + 1}`) : [];
}

/** Adds up the rows by category and year, from most to least. Terms stay in calendar order, which is also alphabetical. */
export function breakdown(rows: ReportRow[], dimension: Dimension): Breakdown {
  const years = academicYears(rows);
  const position = new Map(years.map((year, index) => [year, index]));
  const counted = new Map<string, number[]>();
  for (const row of rows) {
    const name = row[DIMENSIONS[dimension].field];
    const counts = counted.get(name) ?? years.map(() => 0);
    counts[position.get(row.year)!] += row.count;
    counted.set(name, counts);
  }
  const categories = [...counted].map(([name, counts]) => ({ name, counts, total: sum(counts) }));
  categories.sort(dimension === 'term' ? byName : (a, b) => b.total - a.total || byName(a, b));
  const totals = years.map((_, index) => sum(categories.map(({ counts }) => counts[index])));
  return { years, totals, total: sum(totals), categories };
}

/** The first ten categories, plus the selected one when it is further down. */
export function visibleCategories(categories: Category[], selected: string | null, all: boolean): Category[] {
  return all ? categories : categories.filter(({ name }, index) => index < TOP_CATEGORIES || name === selected);
}

/** For example 25%. Small shares are not rounded down to nothing. */
export function share(count: number, total: number): string {
  const percent = total ? (count / total) * 100 : 0;
  return percent > 0 && percent < 1 ? 'less than 1%' : `${Math.round(percent)}%`;
}

/** Rows whose text contains every word of the search. */
export function searchRows(rows: ReportRow[], search: string): ReportRow[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    const text = [row.school, row.course, row.year, row.termDescription, row.reasonForReferral].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
