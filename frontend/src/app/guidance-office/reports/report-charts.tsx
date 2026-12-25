'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Tooltip } from '@/components/ui/tooltip';
import type { ReportRow } from '../types';
import { DIMENSIONS, TOP_CATEGORIES, breakdown, share, visibleCategories, type Breakdown, type Category, type Dimension } from './report-model';

const number = (value: number) => value.toLocaleString('en-US');

function Figure({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="min-w-0 rounded-xl border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg leading-snug font-semibold break-words">{value}</dd>
      <dd className="mt-1 text-sm text-muted-foreground">{detail}</dd>
    </div>
  );
}

function leader({ categories, total }: Breakdown) {
  const [first] = categories;
  const tied = categories.filter((category) => category.total === first.total).length - 1;
  return { value: first.name, detail: `${number(first.total)} of ${number(total)} (${share(first.total, total)})${tied ? `, tied with ${tied} more` : ''}` };
}

function KeyFigures({ rows }: { rows: ReportRow[] }) {
  const reasons = useMemo(() => breakdown(rows, 'reason'), [rows]);
  const schools = useMemo(() => breakdown(rows, 'school'), [rows]);
  const { years, totals } = reasons;
  const [before, latest] = totals.slice(-2);
  const change = latest - before;
  return (
    <dl className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))]">
      <Figure label="Most common reason" {...leader(reasons)} />
      {schools.categories.length > 1 && <Figure label="School with the most" {...leader(schools)} />}
      {years.length > 1 && (
        <Figure label={`Change in ${years.at(-1)}`} value={change === 0 ? 'No change' : `${number(Math.abs(change))} ${change > 0 ? 'more' : 'fewer'}`}
          detail={`${number(latest)}, from ${number(before)} in ${years.at(-2)}`} />
      )}
    </dl>
  );
}

/** One colour, because the length already shows the size. Selecting a bar leaves the others grey. */
function RankedBars({ categories, total, selected, onSelect }: {
  categories: Category[]; total: number; selected: string | null; onSelect?: (name: string | null) => void;
}) {
  const max = Math.max(...categories.map((category) => category.total));
  return (
    <ul className="space-y-1">
      {categories.map(({ name, total: count }) => {
        const label = `${name}: ${number(count)} of ${number(total)} (${share(count, total)})`;
        const active = selected === null || selected === name;
        return (
          <li key={name}>
            <Tooltip label={label}>
              <button type="button" aria-label={label} aria-pressed={onSelect && selected === name} onClick={() => onSelect?.(selected === name ? null : name)}
                className={`grid w-full items-center gap-x-3 gap-y-1 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] ${onSelect ? '' : 'cursor-default'}`}>
                <span className={`min-w-0 break-words ${selected === name ? 'font-semibold' : ''}`}>{name}</span>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-5 min-w-0.5 rounded-r-sm" style={{ width: `calc((100% - 3.5rem) * ${count / max})`, backgroundColor: active ? 'var(--series-1)' : 'var(--series-other)' }} />
                  <span className="font-medium tabular-nums">{number(count)}</span>
                </span>
              </button>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

function YearColumns({ years, counts, totals, name }: { years: string[]; counts: number[]; totals: number[]; name: string | null }) {
  const max = Math.max(...counts);
  return (
    // Focusable so that the keyboard can scroll a long range of years.
    <div tabIndex={0} role="group" aria-label="Counts by academic year" className="overflow-x-auto rounded-md pb-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <ul className="flex min-w-fit">
        {years.map((year, index) => {
          const label = `${year}: ${number(counts[index])}${name === null ? '' : ` of ${number(totals[index])} (${share(counts[index], totals[index])})`}`;
          return (
            <li key={year} className="min-w-14 flex-1 text-center text-xs">
              <Tooltip label={label}>
                <div className="rounded-md hover:bg-muted">
                  <span className="sr-only">{label}</span>
                  <div aria-hidden="true">
                    <div className="flex h-56 flex-col items-center justify-end border-b pt-1">
                      <span className="mb-1 text-sm font-medium tabular-nums">{number(counts[index])}</span>
                      <span className="w-6 rounded-t-sm" style={{ height: `calc((100% - 1.75rem) * ${max ? counts[index] / max : 0})`, minHeight: counts[index] ? 2 : 0, backgroundColor: 'var(--series-1)' }} />
                    </div>
                    <span className="block py-1.5 text-muted-foreground tabular-nums">{year.slice(0, 5)}<br />{year.slice(5)}</span>
                  </div>
                </div>
              </Tooltip>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The shading shows where the high counts are. The numbers keep every value readable without it. */
function YearTable({ data: { years, totals, total }, categories, label }: { data: Breakdown; categories: Category[]; label: string }) {
  const max = Math.max(...categories.flatMap(({ counts }) => counts));
  const complete = categories.reduce((sum, category) => sum + category.total, 0) === total;
  return (
    <div tabIndex={0} role="group" aria-label={`${label} by academic year`} className="overflow-x-auto rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <table className="w-full border-separate border-spacing-0.5 text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th scope="col" className="px-2 py-1.5 text-left font-medium">{label}</th>
            {years.map((year) => <th key={year} scope="col" className="px-2 py-1.5 text-right font-medium whitespace-nowrap">{year}</th>)}
            <th scope="col" className="px-2 py-1.5 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {categories.map((category) => (
            <tr key={category.name}>
              <th scope="row" className="min-w-40 px-2 py-1.5 text-left font-normal">{category.name}</th>
              {category.counts.map((count, index) => (
                <td key={years[index]} className="rounded-sm px-2 py-1.5 text-right tabular-nums"
                  style={{ backgroundColor: `color-mix(in oklab, var(--series-1) ${count ? 8 + (count / max) * 42 : 0}%, var(--card))` }}>{number(count)}</td>
              ))}
              <td className="px-2 py-1.5 text-right font-medium tabular-nums">{number(category.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-medium">
            <th scope="row" className="px-2 py-1.5 text-left">{complete ? 'Total' : 'Total, including those not shown'}</th>
            {totals.map((count, index) => <td key={years[index]} className="px-2 py-1.5 text-right tabular-nums">{number(count)}</td>)}
            <td className="px-2 py-1.5 text-right tabular-nums">{number(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function ReportCharts({ rows, byCourse }: { rows: ReportRow[]; byCourse: boolean }) {
  const [dimension, setDimension] = useState<Dimension>('reason');
  const [selected, setSelected] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const data = useMemo(() => breakdown(rows, dimension), [rows, dimension]);
  const { years, totals, total, categories } = data;
  const shown = visibleCategories(categories, selected, all);
  const chosen = categories.find(({ name }) => name === selected);
  const dimensions = (Object.keys(DIMENSIONS) as Dimension[]).filter((key) => key !== 'course' || byCourse);
  const { label, plural } = DIMENSIONS[dimension];
  const trend = years.length > 1;

  function changeDimension(next: Dimension) {
    setDimension(next);
    setSelected(null);
    setAll(false);
  }

  return (
    <section aria-label="Charts" className="space-y-4">
      <KeyFigures rows={rows} />
      <div className="space-y-6 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="mr-auto self-center font-semibold">Referral reasons{dimension !== 'reason' && ` by ${label.toLowerCase()}`}</h2>
          <div className="grid gap-1.5">
            <Label htmlFor="chart-dimension">Show by</Label>
            <NativeSelect id="chart-dimension" className="w-32" value={dimension} onChange={(event) => changeDimension(event.target.value as Dimension)}>
              {dimensions.map((key) => <option key={key} value={key}>{DIMENSIONS[key].label}</option>)}
            </NativeSelect>
          </div>
          {trend && dimension === 'course' && (
            <div className="grid gap-1.5">
              <span aria-hidden="true" className="block text-sm leading-none font-medium">Course</span>
              <Combobox aria-label="Course in the chart" className="w-52" items={categories.map(({ name }) => name).sort((a, b) => a.localeCompare(b))} value={selected} onValueChange={setSelected}
                getKey={(item) => item} getLabel={(item) => item} placeholder="All courses" emptyText="No matching course." />
            </div>
          )}
        </div>

        <div className={`grid gap-8 ${trend ? 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : ''}`}>
          <div className="min-w-0 space-y-3">
            <div>
              <h3 className="text-sm font-medium">{trend ? 'All years together' : years[0]}</h3>
              {trend && <p className="text-sm text-muted-foreground">Select a bar to see its trend.</p>}
            </div>
            <RankedBars categories={shown} total={total} selected={selected} onSelect={trend ? setSelected : undefined} />
            {categories.length > TOP_CATEGORIES && (
              <Button type="button" variant="outline" size="sm" onClick={() => setAll(!all)}>
                {all ? `Show the top ${TOP_CATEGORIES}` : `Show all ${categories.length} ${plural}`}
              </Button>
            )}
          </div>
          {trend && (
            <div className="min-w-0 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0" aria-live="polite">
                  <h3 className="text-sm font-medium">By academic year</h3>
                  <p className="text-sm break-words text-muted-foreground">{chosen ? chosen.name : `All ${plural}`}</p>
                </div>
                {chosen && <Button type="button" variant="outline" size="sm" onClick={() => setSelected(null)}>Show all</Button>}
              </div>
              <YearColumns years={years} counts={chosen?.counts ?? totals} totals={totals} name={chosen?.name ?? null} />
            </div>
          )}
        </div>

        {trend && (
          <div className="space-y-3 border-t pt-4">
            <div>
              <h3 className="text-sm font-medium">{label} and academic year</h3>
              <p className="text-sm text-muted-foreground">Stronger shading means a higher count.</p>
            </div>
            <YearTable data={data} categories={shown} label={label} />
          </div>
        )}
      </div>
    </section>
  );
}
