import { NoAccessIcon } from '@/lib/icons';

export function NoAccess({ what }: { what: string }) {
  return (
    <div role="alert" className="mx-auto mt-16 max-w-md rounded-xl border border-warning/40 bg-card p-8 text-center">
      <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-warning-muted text-warning"><NoAccessIcon className="size-6" /></span>
      <h1 className="text-lg font-semibold">You don’t have access to {what}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Ask an administrator to grant you the required permission.</p>
    </div>
  );
}
