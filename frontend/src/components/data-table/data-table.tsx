'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  functionalUpdate,
  useTable,
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type RowData,
  type SortingState,
  type Updater,
} from '@tanstack/react-table';
import { CloseIcon, ColumnsIcon, SortAscIcon, SortDescIcon, SortIcon as SortNeutralIcon } from '@/lib/icons';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { features, type AppFeatures } from './features';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AppColumnDef<TData extends RowData> = ColumnDef<AppFeatures, TData, any>;
type AnyColumn<TData extends RowData> = Column<AppFeatures, TData, unknown>;

type Props<TData extends RowData> = {
  columns: AppColumnDef<TData>[];
  data: TData[];
  getRowId: (row: TData) => string;
  /**
   * 'server': sorting and filtering live in the URL (?sort=&dir=&<columnId>=) and the page refetches.
   * 'client': the rows given are all there is, so the table sorts and filters them itself.
   */
  mode: 'server' | 'client';
  /** Columns that start hidden (and have no entry in the Columns menu if they cannot be hidden). */
  initialHidden?: string[];
  emptyMessage: string;
  /** Client mode: show the rows in pages of this size. */
  pageSize?: number;
};

const emptyFilters: ColumnFiltersState = [];
const emptySorting: SortingState = [];

function SortIcon({ direction }: { direction: false | 'asc' | 'desc' }) {
  if (direction === 'asc') return <SortAscIcon className="size-3.5" />;
  if (direction === 'desc') return <SortDescIcon className="size-3.5" />;
  return <SortNeutralIcon className="size-3.5 opacity-40" />;
}

function FilterField<TData extends RowData>({ column }: { column: AnyColumn<TData> }) {
  const meta = column.columnDef.meta?.filter;
  const current = typeof column.getFilterValue() === 'string' ? (column.getFilterValue() as string) : '';
  const [text, setText] = useState(current);
  const id = `filter-${column.id}`;

  // Follow outside changes (Clear, back/forward navigation).
  useEffect(() => setText(current), [current]);
  // Text is applied after a short pause so each keystroke does not refetch.
  useEffect(() => {
    if (meta?.type !== 'text' || text === current) return;
    const timer = setTimeout(() => column.setFilterValue(text.trim() ? text : undefined), 350);
    return () => clearTimeout(timer);
  }, [text, current, column, meta?.type]);

  if (!meta) return null;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{meta.label}</Label>
      {meta.type === 'select' ? (
        <NativeSelect id={id} value={current} className="w-44" onChange={(e) => column.setFilterValue(e.target.value || undefined)}>
          <option value="">All</option>
          {meta.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </NativeSelect>
      ) : (
        <Input id={id} type={meta.type === 'date' ? 'date' : 'text'} value={meta.type === 'date' ? current : text}
          placeholder={meta.placeholder} className={meta.type === 'date' ? 'w-40' : 'w-48'}
          onChange={(e) => (meta.type === 'date' ? column.setFilterValue(e.target.value || undefined) : setText(e.target.value))} />
      )}
    </div>
  );
}

export function DataTable<TData extends RowData>({ columns, data, getRowId, mode, initialHidden = [], emptyMessage, pageSize }: Props<TData>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, startNavigation] = useTransition();
  const server = mode === 'server';

  const filterIds = useMemo(
    () => columns.flatMap((c) => (c.meta?.filter ? [String(c.id ?? ('accessorKey' in c ? c.accessorKey : ''))] : [])),
    [columns],
  );

  // Table state. In server mode the URL is the source of truth; in client mode it is local.
  const [localSorting, setLocalSorting] = useState<SortingState>(emptySorting);
  const [localFilters, setLocalFilters] = useState<ColumnFiltersState>(emptyFilters);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>(() => Object.fromEntries(initialHidden.map((id) => [id, false])));

  const paramsKey = searchParams.toString();
  const urlSorting = useMemo<SortingState>(() => {
    const sort = new URLSearchParams(paramsKey).get('sort');
    return sort ? [{ id: sort, desc: new URLSearchParams(paramsKey).get('dir') === 'desc' }] : emptySorting;
  }, [paramsKey]);
  const urlFilters = useMemo<ColumnFiltersState>(() => {
    const params = new URLSearchParams(paramsKey);
    return filterIds.flatMap((id) => (params.get(id) ? [{ id, value: params.get(id) as string }] : []));
  }, [paramsKey, filterIds]);

  const sorting = server ? urlSorting : localSorting;
  const columnFilters = server ? urlFilters : localFilters;

  const pushParams = useCallback((mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(paramsKey);
    mutate(params);
    params.delete('page'); // a different sort or filter starts again from page 1
    const qs = params.toString();
    startNavigation(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }, [paramsKey, pathname, router]);

  // Updaters are applied to the latest state through refs so rapid changes do not clobber each other.
  const sortingRef = useRef(sorting);
  const filtersRef = useRef(columnFilters);
  sortingRef.current = sorting;
  filtersRef.current = columnFilters;

  const onSortingChange = useCallback((updater: Updater<SortingState>) => {
    const next = functionalUpdate(updater, sortingRef.current);
    if (!server) return setLocalSorting(next);
    pushParams((params) => {
      params.delete('sort');
      params.delete('dir');
      if (next[0]) {
        params.set('sort', next[0].id);
        params.set('dir', next[0].desc ? 'desc' : 'asc');
      }
    });
  }, [server, pushParams]);

  const onColumnFiltersChange = useCallback((updater: Updater<ColumnFiltersState>) => {
    const next = functionalUpdate(updater, filtersRef.current);
    if (!server) return setLocalFilters(next);
    pushParams((params) => {
      for (const id of filterIds) params.delete(id);
      for (const f of next) if (typeof f.value === 'string' && f.value) params.set(f.id, f.value);
    });
  }, [server, pushParams, filterIds]);

  const table = useTable({
    features,
    columns,
    data,
    getRowId,
    state: { sorting, columnFilters, columnVisibility },
    onSortingChange,
    onColumnFiltersChange,
    onColumnVisibilityChange: setColumnVisibility,
    manualSorting: server,
    manualFiltering: server,
    enableSortingRemoval: true,
    sortDescFirst: false,
  });

  const filterColumns = table.getAllLeafColumns().filter((c) => c.columnDef.meta?.filter) as AnyColumn<TData>[];
  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide()) as AnyColumn<TData>[];
  const activeFilters = columnFilters.length;

  const [page, setPage] = useState(1);
  // Different rows or a different order start again from page 1.
  useEffect(() => setPage(1), [data, localSorting, localFilters]);
  const rows = table.getRowModel().rows;
  const pages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;
  const current = Math.min(page, pages);
  const visibleRows = pageSize ? rows.slice((current - 1) * pageSize, current * pageSize) : rows;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {filterColumns.map((column) => <FilterField key={column.id} column={column} />)}
        {activeFilters > 0 && (
          <Button variant="ghost" onClick={() => table.resetColumnFilters(true)}><CloseIcon className="size-4" />Clear filters</Button>
        )}
        {hideable.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" className="ml-auto" />}><ColumnsIcon className="size-4" />Columns</DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {hideable.map((column) => (
                <DropdownMenuCheckboxItem key={column.id} checked={column.getIsVisible()} onCheckedChange={(v) => column.toggleVisibility(!!v)}>
                  {column.columnDef.meta?.label ?? column.id}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className={cn('overflow-hidden rounded-xl border bg-card transition-opacity', navigating && 'opacity-60')} aria-busy={navigating}>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const column = header.column;
                  const sortable = column.getCanSort();
                  const direction = column.getIsSorted();
                  const end = column.columnDef.meta?.align === 'end';
                  return (
                    <TableHead key={header.id} className={cn(end && 'text-right')}
                      aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : sortable ? 'none' : undefined}>
                      {header.isPlaceholder ? null : sortable ? (
                        <button type="button" onClick={column.getToggleSortingHandler()}
                          className={cn('-mx-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50', end && 'flex-row-reverse')}>
                          <table.FlexRender header={header} /><SortIcon direction={direction} />
                        </button>
                      ) : <table.FlexRender header={header} />}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={Math.max(1, table.getVisibleLeafColumns().length)} className="h-24 text-center text-muted-foreground">{emptyMessage}</TableCell></TableRow>
            )}
            {visibleRows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className={cn(cell.column.columnDef.meta?.align === 'end' && 'text-right')}><table.FlexRender cell={cell} /></TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {pages > 1 && (
        <nav aria-label="Table pages" className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
          <span className="mr-2">Page {current} of {pages}</span>
          <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</Button>
        </nav>
      )}
    </div>
  );
}
