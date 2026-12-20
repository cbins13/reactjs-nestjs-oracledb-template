import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  metaHelper,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
} from '@tanstack/react-table';

export type FilterOption = { value: string; label: string };

/** A filter control rendered above the table for a column. */
export type FilterMeta = {
  label: string;
  type: 'text' | 'select' | 'date';
  options?: FilterOption[];
  placeholder?: string;
};

export type DataTableColumnMeta = {
  /** Shown in the "Columns" menu instead of the column id. */
  label?: string;
  filter?: FilterMeta;
  align?: 'end';
};

/** One shared registry: sorting, per-column filtering and column visibility. */
export const features = tableFeatures({
  columnMeta: metaHelper<DataTableColumnMeta>(),
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
  columnFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  columnVisibilityFeature,
});

export type AppFeatures = typeof features;
