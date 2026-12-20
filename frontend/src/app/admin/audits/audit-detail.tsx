'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatDateTime } from '@/lib/format';
import type { AuditRecord } from '@/lib/types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function show(value: unknown): string {
  if (value === undefined) return '—';
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/** Field-by-field old → new table; falls back to raw JSON when the values are not plain objects. */
function Changes({ oldValues, newValues }: { oldValues: unknown; newValues: unknown }) {
  if (oldValues == null && newValues == null) return <p className="text-sm text-muted-foreground">No values were recorded for this event.</p>;
  if ((oldValues != null && !isRecord(oldValues)) || (newValues != null && !isRecord(newValues))) {
    return <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs">{JSON.stringify({ oldValues, newValues }, null, 2)}</pre>;
  }
  const before = (oldValues ?? {}) as Record<string, unknown>;
  const after = (newValues ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return (
    <div className="overflow-hidden rounded-lg border text-sm">
      <div className="grid grid-cols-[110px_1fr_1fr] gap-3 border-b bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground">
        <span>Field</span><span>Before</span><span>After</span>
      </div>
      {keys.map((key) => (
        <div key={key} className="grid grid-cols-[110px_1fr_1fr] gap-3 border-b px-3 py-2 last:border-b-0">
          <span className="font-medium break-words">{key}</span>
          <span className="break-words text-destructive/90">{key in before ? show(before[key]) : '—'}</span>
          <span className="break-words text-primary">{key in after ? show(after[key]) : '—'}</span>
        </div>
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function AuditDetailButton({ audit }: { audit: AuditRecord }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} aria-label={`Details of event ${audit.id}`}>Details</Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">Event #{audit.id} <Badge variant="outline">{audit.event}</Badge></SheetTitle>
            <SheetDescription>{formatDateTime(audit.createdon)}</SheetDescription>
          </SheetHeader>
          <div className="space-y-6 px-4 pb-6">
            <dl>
              <Row label="Record">{audit.auditableType} #{audit.auditableId}</Row>
              <Row label="Done by">{audit.actor ? `${audit.actor.displayname} (@${audit.actor.username})` : audit.userId ? `User #${audit.userId} (deleted)` : 'System'}</Row>
              <Row label="Tag">{audit.tags ?? '—'}</Row>
              <Row label="IP address">{audit.ipAddress ?? '—'}</Row>
              <Row label="Request">{audit.url ?? '—'}</Row>
              <Row label="Browser">{audit.userAgent ?? '—'}</Row>
            </dl>
            <div><h3 className="mb-2 text-sm font-medium">Changes</h3><Changes oldValues={audit.oldValues} newValues={audit.newValues} /></div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
