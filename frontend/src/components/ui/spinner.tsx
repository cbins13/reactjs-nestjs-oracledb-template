import { Icon } from '@/components/ui/icon';
import { LoadingIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

/** Inline loading indicator. Keeps spinning (slowly) under reduced-motion. */
export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <Icon icon={LoadingIcon} data-slot="spinner" className={cn('animate-spin', className)} aria-label={label} role={label ? 'status' : undefined} />
  );
}
