'use client';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ErrorIcon } from '@/lib/icons';

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto mt-16 max-w-md rounded-xl border border-destructive/25 bg-card p-8 text-center">
      <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-destructive-muted text-destructive"><Icon icon={ErrorIcon} size="xl" /></span>
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted-foreground">{error.message || 'An unexpected error occurred.'}</p>
      <Button className="mt-5" onClick={reset}>Try again</Button>
    </div>
  );
}
