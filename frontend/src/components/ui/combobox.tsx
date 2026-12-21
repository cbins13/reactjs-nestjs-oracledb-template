'use client';

import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox';
import { CheckIcon, ChevronDownIcon, CloseIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

/**
 * A type-to-filter select. Pass `items`, say how each one is labelled, and
 * handle `onValueChange`. Typing narrows the list; picking an item fills the input.
 */
export function Combobox<Item>({
  items,
  value,
  onValueChange,
  getLabel,
  getKey,
  placeholder,
  emptyText = 'No results.',
  disabled,
  className,
  'aria-label': ariaLabel,
}: {
  items: Item[];
  value: Item | null;
  onValueChange: (item: Item | null) => void;
  getLabel: (item: Item) => string;
  getKey: (item: Item) => string | number;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
  'aria-label': string;
}) {
  return (
    <ComboboxPrimitive.Root
      items={items}
      value={value}
      onValueChange={(next) => onValueChange(next as Item | null)}
      itemToStringLabel={getLabel}
      isItemEqualToValue={(a, b) => getKey(a) === getKey(b)}
      disabled={disabled}
      autoHighlight
    >
      <ComboboxPrimitive.InputGroup
        className={cn(
          'relative flex h-8 w-full items-center rounded-lg border border-input bg-transparent transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-disabled:cursor-not-allowed has-disabled:opacity-50 dark:bg-input/30',
          className,
        )}
      >
        <ComboboxPrimitive.Input
          aria-label={ariaLabel}
          placeholder={placeholder}
          className="h-full min-w-0 flex-1 bg-transparent pl-2.5 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
        <ComboboxPrimitive.Clear
          aria-label="Clear selection"
          className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground"
        >
          <CloseIcon className="size-3.5" />
        </ComboboxPrimitive.Clear>
        <ComboboxPrimitive.Trigger
          aria-label="Show options"
          className="flex size-7 shrink-0 items-center justify-center text-muted-foreground"
        >
          <ChevronDownIcon className="size-4" />
        </ComboboxPrimitive.Trigger>
      </ComboboxPrimitive.InputGroup>
      <ComboboxPrimitive.Portal>
        <ComboboxPrimitive.Positioner sideOffset={4} className="isolate z-50 outline-none">
          <ComboboxPrimitive.Popup className="w-(--anchor-width) min-w-56 max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 transition-[scale,opacity] duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <ComboboxPrimitive.Empty className="px-3 py-3 text-sm text-muted-foreground empty:hidden">
              {emptyText}
            </ComboboxPrimitive.Empty>
            <ComboboxPrimitive.List className="max-h-64 overflow-y-auto overscroll-contain p-1 outline-0 data-empty:p-0">
              {(item: Item) => (
                <ComboboxPrimitive.Item
                  key={getKey(item)}
                  value={item}
                  className="relative flex cursor-default items-center gap-2 rounded-md py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  <span className="min-w-0 flex-1 truncate">{getLabel(item)}</span>
                  <ComboboxPrimitive.ItemIndicator className="absolute right-2 flex size-4 items-center justify-center">
                    <CheckIcon className="size-4" />
                  </ComboboxPrimitive.ItemIndicator>
                </ComboboxPrimitive.Item>
              )}
            </ComboboxPrimitive.List>
          </ComboboxPrimitive.Popup>
        </ComboboxPrimitive.Positioner>
      </ComboboxPrimitive.Portal>
    </ComboboxPrimitive.Root>
  );
}
