import { CircleAlert } from 'lucide-react';

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex gap-2.5 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm leading-5 text-destructive">
      <CircleAlert className="mt-0.5 size-4 shrink-0" /><span>{message}</span>
    </div>
  );
}

export function FormSuccess({ message }: { message: string }) {
  if (!message) return null;
  return <p role="status" className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-primary">{message}</p>;
}
