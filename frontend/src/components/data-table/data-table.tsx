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
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { BulkDeleteBar, type BulkDelete } from './bulk-delete';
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
  /** Client mode: let people change the page size. Include `pageSize` in the list. */
  pageSizes?: number[];
  /**
   * Lets people select rows on the visible page and delete them together. Required, so every table decides:
   * pass null when the rows cannot be deleted, or this person may not delete them.
   */
  bulkDelete: BulkDelete<TData> | null;
};

const emptyFilters: ColumnFiltersState = [];
const emptySorting: SortingState = [];
const nothingSelected: ReadonlySet<string> = new Set();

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

/** A row that cannot be deleted keeps a disabled checkbox that says why. */
function SelectCell<TData>({ row, bulk, checked, onChange }: { row: TData; bulk: BulkDelete<TData>; checked: boolean; onChange: (on: boolean) => void }) {
  const reason = bulk.blocked?.(row);
  return (
    <TableCell className="w-10 pl-3" title={reason}>
      <Checkbox aria-label={reason ? `${bulk.label(row)}: ${reason}` : `Select ${bulk.label(row)}`} disabled={Boolean(reason)}
        checked={checked && !reason} onCheckedChange={onChange} />
    </TableCell>
  );
}

export function DataTable<TData extends RowData>({ columns, data, getRowId, mode, initialHidden = [], emptyMessage, pageSize: initialPageSize, pageSizes, bulkDelete }: Props<TData>) {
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
  const [pageSize, setPageSize] = useState(initialPageSize);
  // Different rows or a different order start again from page 1.
  useEffect(() => setPage(1), [data, localSorting, localFilters]);
  const rows = table.getRowModel().rows;
  const pages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;
  const current = Math.min(page, pages);
  const visibleRows = pageSize ? rows.slice((current - 1) * pageSize, current * pageSize) : rows;

  const [selectedIds, setSelectedIds] = useState(nothingSelected);
  // A different page, order or filter clears the selection, so nobody deletes rows they can no longer see.
  useEffect(() => setSelectedIds(nothingSelected), [paramsKey, localSorting, localFilters, current, pageSize]);
  const selectable = bulkDelete ? visibleRows.filter((row) => !bulkDelete.blocked?.(row.original)) : [];
  // Rows that disappeared in a refresh are left out.
  const selected = selectable.filter((row) => selectedIds.has(row.id));
  const allSelected = selected.length > 0 && selected.length === selectable.length;

  function select(ids: string[], on: boolean) {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      for (const id of ids) if (on) next.add(id); else next.delete(id);
      return next;
    });
  }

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

      {/* Kept while the table is empty: the confirmation may still be open when the last rows go. */}
      {bulkDelete && (
        <BulkDeleteBar bulk={bulkDelete} selected={selected.map((row) => row.original)} getRowId={getRowId}
          canSelect={selectable.length > 0} onClear={() => setSelectedIds(nothingSelected)} />
      )}

      <div className={cn('overflow-hidden rounded-xl border bg-card transition-opacity', navigating && 'opacity-60')} aria-busy={navigating}>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {bulkDelete && (
                  <TableHead className="w-10 pl-3">
                    <Checkbox aria-label={`Select all ${bulkDelete.noun[1]} on this page`} disabled={selectable.length === 0}
                      checked={allSelected} indeterminate={selected.length > 0 && !allSelected}
                      onCheckedChange={(on) => select(selectable.map((row) => row.id), on)} />
                  </TableHead>
                )}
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
              <TableRow><TableCell colSpan={Math.max(1, table.getVisibleLeafColumns().length) + (bulkDelete ? 1 : 0)} className="h-24 text-center text-muted-foreground">{emptyMessage}</TableCell></TableRow>
            )}
            {visibleRows.map((row) => (
              <TableRow key={row.id} data-state={bulkDelete && selectedIds.has(row.id) ? 'selected' : undefined}>
                {bulkDelete && <SelectCell row={row.original} bulk={bulkDelete} checked={selectedIds.has(row.id)} onChange={(on) => select([row.id], on)} />}
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className={cn(cell.column.columnDef.meta?.align === 'end' && 'text-right')}><table.FlexRender cell={cell} /></TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {(pages > 1 || pageSizes) && (
        <nav aria-label="Table pages" className="flex flex-wrap items-center justify-end gap-2 text-sm text-muted-foreground">
          {pageSizes && (
            <label className="mr-auto flex items-center gap-2">Rows per page
              <NativeSelect value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
                {pageSizes.map((size) => <option key={size}>{size}</option>)}
              </NativeSelect>
            </label>
          )}
          <span className="mr-2">Page {current} of {pages}</span>
          <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</Button>
        </nav>
      )}
    </div>
  );
}
