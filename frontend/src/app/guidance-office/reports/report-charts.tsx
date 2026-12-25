'use client';

import type { CSSProperties } from 'react';
import { Tooltip } from '@/components/ui/tooltip';
import type { CourseRanking, YearChart } from './report-model';

/** The green and violet of the light theme are dark enough to need white letters. */
const DARK_FILLS = [5, 6];

/** A series is told apart by its letter as well as its colour. */
function seriesMark(chart: YearChart, index: number): { letter: string; style: CSSProperties } {
  const combined = Boolean(chart.series[index].members);
  return {
    letter: combined ? '+' : String.fromCharCode(65 + index),
    style: {
      backgroundColor: combined ? 'var(--series-other)' : `var(--series-${index + 1})`,
      color: !combined && DARK_FILLS.includes(index) ? 'var(--series-ink-dark-fill)' : 'var(--series-ink)',
    },
  };
}

export function YearBars({ chart }: { chart: YearChart }) {
  const max = Math.max(...chart.years.map(({ total }) => total));
  const legend = chart.series.length > 1;
  return (
    <div className="space-y-5">
      <ul className="space-y-3">
        {chart.years.map(({ year, total, counts }) => (
          <li key={year} className="grid grid-cols-[5.5rem_1fr] items-center gap-3 text-sm">
            <span className="tabular-nums">{year}</span>
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 min-w-0 gap-0.5" style={{ width: `calc((100% - 4rem) * ${total / max})` }}>
                {chart.series.map(({ name }, index) => {
                  if (!counts[index]) return null;
                  const { letter, style } = seriesMark(chart, index);
                  const label = `${name}, ${year}: ${counts[index]} of ${total}`;
                  return (
                    <Tooltip key={name} label={label}>
                      <button type="button" aria-label={label} style={{ ...style, flexGrow: counts[index] }}
                        className="h-full min-w-0.5 basis-0 overflow-hidden text-xs font-medium outline-offset-2 last:rounded-r-sm focus-visible:outline-2 focus-visible:outline-ring">
                        {legend && letter}
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
              <span className="font-medium tabular-nums"><span className="sr-only">Total </span>{total}</span>
            </div>
          </li>
        ))}
      </ul>
      {legend && (
        <ul aria-label="Legend" className="grid gap-x-6 gap-y-2 border-t pt-4 text-sm sm:grid-cols-2">
          {chart.series.map(({ name, total, members }, index) => {
            const { letter, style } = seriesMark(chart, index);
            return (
              <li key={`${name}-${index}`} className="flex items-start gap-2">
                <span aria-hidden="true" style={style} className="grid size-5 shrink-0 place-items-center rounded-sm text-xs font-medium">{letter}</span>
                <span className="min-w-0 flex-1">{name}{members && <span className="block text-xs text-muted-foreground">{members.join('; ')}</span>}</span>
                <span className="tabular-nums text-muted-foreground">{total}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Every bar is labelled with its year, so the years need no colours or legend. */
export function CourseBars({ ranking }: { ranking: CourseRanking }) {
  const max = Math.max(...ranking.courses.flatMap(({ counts }) => counts));
  return (
    // Focusable so that the keyboard can scroll a long list.
    <ol tabIndex={0} aria-label="Courses, from most to least" className="max-h-[36rem] space-y-4 overflow-y-auto pr-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      {ranking.courses.map(({ name, members, total, counts }) => (
        <li key={members ? 'combined' : `course-${name}`} className="text-sm">
          <p className="flex justify-between gap-4 font-medium">
            <span className="min-w-0">{name}{members && <span className="font-normal text-muted-foreground"> ({members.length} more courses)</span>}</span>
            <span className="tabular-nums"><span className="sr-only">Total </span>{total}</span>
          </p>
          <ul className="mt-1.5 space-y-0.5">
            {ranking.years.map((year, index) => (
              <li key={year} className="grid grid-cols-[5.5rem_1fr] items-center gap-3 text-xs text-muted-foreground">
                <span className="tabular-nums">{year}</span>
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-3.5 rounded-r-sm"
                    style={{ width: `calc((100% - 3rem) * ${counts[index] / max})`, backgroundColor: members ? 'var(--series-other)' : 'var(--series-1)' }} />
                  <span className="tabular-nums">{counts[index]}</span>
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
