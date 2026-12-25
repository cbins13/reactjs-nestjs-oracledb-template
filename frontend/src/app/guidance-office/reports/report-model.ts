import type { ReportRow } from '../types';

export const DIMENSIONS = {
  reason: { label: 'Reason', field: 'reasonForReferral' },
  term: { label: 'Term', field: 'termDescription' },
  school: { label: 'School', field: 'school' },
  course: { label: 'Course', field: 'course' },
} as const;
export type Dimension = keyof typeof DIMENSIONS;

/** More colours than this cannot be told apart, so smaller series are combined. */
export const MAX_SERIES = 8;
export const TOP_COURSES = 10;

/** `members` lists what a combined entry stands for. A real course named "Other" has none. */
export type Series = { name: string; total: number; members?: string[] };
export type YearChart = { series: Series[]; years: { year: string; total: number; counts: number[] }[] };
export type CourseRanking = { years: string[]; courses: (Series & { counts: number[] })[] };

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const byTotal = (a: Series, b: Series) => b.total - a.total || byName(a, b);

/** Adds up the rows by category and year. Years without a value for a category count as 0. */
function tally(rows: ReportRow[], dimension: Dimension) {
  const years = [...new Set(rows.map(({ year }) => year))].sort();
  const categories = new Map<string, number[]>();
  for (const row of rows) {
    const name = row[DIMENSIONS[dimension].field];
    const counts = categories.get(name) ?? years.map(() => 0);
    counts[years.indexOf(row.year)] += row.count;
    categories.set(name, counts);
  }
  return { years, categories: [...categories].map(([name, counts]) => ({ name, counts, total: sum(counts) })) };
}

function combine(categories: { name: string; counts: number[]; total: number }[], years: string[], name: string) {
  return {
    name, members: categories.map((category) => category.name).sort((a, b) => a.localeCompare(b)),
    counts: years.map((_, index) => sum(categories.map(({ counts }) => counts[index]))),
    total: sum(categories.map(({ total }) => total)),
  };
}

/** One stacked bar per academic year. The series are alphabetical, with any combined one last. */
export function yearChart(rows: ReportRow[], dimension: Dimension): YearChart {
  const { years, categories } = tally(rows, dimension);
  const ranked = [...categories].sort(byTotal);
  const separate = ranked.length > MAX_SERIES ? ranked.slice(0, MAX_SERIES - 1) : ranked;
  const rest = ranked.slice(separate.length);
  const series: (Series & { counts: number[] })[] = [...separate].sort(byName);
  if (rest.length) series.push(combine(rest, years, 'All others'));
  return {
    series: series.map(({ counts: _counts, ...entry }) => entry),
    years: years.map((year, index) => {
      const counts = series.map((entry) => entry.counts[index]);
      return { year, counts, total: sum(counts) };
    }),
  };
}

/** Courses from most to least, with everything after the first ten combined unless `all` is set. */
export function courseRanking(rows: ReportRow[], all: boolean): CourseRanking {
  const { years, categories } = tally(rows, 'course');
  const ranked = [...categories].sort(byTotal);
  const shown = all ? ranked : ranked.slice(0, TOP_COURSES);
  const rest = ranked.slice(shown.length);
  return { years, courses: rest.length ? [...shown, combine(rest, years, 'Other')] : shown };
}

/** Rows whose text contains every word of the search. */
export function searchRows(rows: ReportRow[], search: string): ReportRow[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    const text = [row.school, row.course, row.year, row.termDescription, row.reasonForReferral].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
