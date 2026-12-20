'use client';

import { useEffect, useState } from 'react';
import { StatusAlert, StatusPill } from '@/components/ui/status';
import { Skeleton } from '@/components/ui/skeleton';

type HealthResponse = { status: string; timestamp: string };

export default function BackendHealth() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function checkHealth() {
      try {
        const response = await fetch('/api/health', { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error(`Health check failed: ${response.status}`);
        const data: unknown = await response.json();
        if (
          !data || typeof data !== 'object' ||
          !('status' in data) || typeof data.status !== 'string' ||
          !('timestamp' in data) || typeof data.timestamp !== 'string'
        ) throw new Error('Invalid health response');
        if (!controller.signal.aborted) setHealth({ status: data.status, timestamp: data.timestamp });
      } catch {
        if (!controller.signal.aborted) setError('Backend unreachable — is the API running?');
      }
    }
    void checkHealth();
    return () => controller.abort();
  }, []);

  const healthy = health?.status.toLowerCase() === 'ok';

  return (
    <section aria-live="polite" className="space-y-3">
      <h2 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Backend health</h2>
      {error && <StatusAlert status="error" title="Backend unreachable">Is the API running?</StatusAlert>}
      {health && (
        <dl className="grid grid-cols-[100px_1fr] items-center gap-y-2 text-sm">
          <dt className="font-medium">Status</dt>
          <dd><StatusPill status={healthy ? 'success' : 'warning'} pulse={healthy}>{health.status}</StatusPill></dd>
          <dt className="font-medium">Checked</dt>
          <dd className="text-muted-foreground">{health.timestamp}</dd>
        </dl>
      )}
      {!health && !error && (
        <div className="space-y-2" aria-busy="true">
          <StatusPill status="loading">Checking…</StatusPill>
          <Skeleton className="h-4 w-48" />
        </div>
      )}
    </section>
  );
}
