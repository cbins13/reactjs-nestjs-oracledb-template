import { ShieldAlert } from 'lucide-react';

export function NoAccess({ what }: { what: string }) {
  return (
    <div role="alert" className="mx-auto mt-16 max-w-md rounded-xl border bg-card p-8 text-center">
      <ShieldAlert className="mx-auto mb-4 size-8 text-muted-foreground" />
      <h1 className="text-lg font-semibold">You don’t have access to {what}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Ask an administrator to grant you the required permission.</p>
    </div>
  );
}
