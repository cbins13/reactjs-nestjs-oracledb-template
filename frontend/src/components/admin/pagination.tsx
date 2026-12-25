import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronLeftIcon, ChevronRightIcon } from '@/lib/icons';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Previous/next links that keep the other query parameters. A page past the end, for example after
 * everything on the last page was deleted, goes to the last page that exists.
 */
export function Pagination({ page, limit, total, basePath, query }: {
  page: number; limit: number; total: number; basePath: string; query: Record<string, string>;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const href = (target: number) => {
    const params = new URLSearchParams(Object.entries(query).filter(([, v]) => v));
    if (target > 1) params.set('page', String(target));
    const qs = params.toString();
    return `${basePath}${qs ? `?${qs}` : ''}`;
  };
  if (page > pages) redirect(href(pages));
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const link = cn(buttonVariants({ variant: 'outline', size: 'sm' }));
  const off = cn(link, 'pointer-events-none opacity-50');
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
      <span>{total === 0 ? 'No results' : `${from}–${to} of ${total}`}</span>
      <div className="flex items-center gap-2">
        <span className="mr-2">Page {page} of {pages}</span>
        {page > 1
          ? <Link href={href(page - 1)} className={link}><ChevronLeftIcon className="size-3.5" />Previous</Link>
          : <span aria-disabled="true" className={off}><ChevronLeftIcon className="size-3.5" />Previous</span>}
        {page < pages
          ? <Link href={href(page + 1)} className={link}>Next<ChevronRightIcon className="size-3.5" /></Link>
          : <span aria-disabled="true" className={off}>Next<ChevronRightIcon className="size-3.5" /></span>}
      </div>
    </nav>
  );
}
