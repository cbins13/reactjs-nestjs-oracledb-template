'use client';

import { useEffect, useState } from 'react';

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

  return (
    <section aria-live="polite">
      <h2 style={{ fontSize: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#888' }}>
        Backend Health
      </h2>
      {error && <p style={{ color: '#c00' }}>{error}</p>}
      {health && (
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <tbody>
            {Object.entries(health).map(([key, value]) => (
              <tr key={key} style={{ borderBottom: '1px solid #eee' }}>
                <th scope="row" style={{ padding: '8px 0', textAlign: 'left', fontWeight: 600, width: 120 }}>{key}</th>
                <td style={{ padding: '8px 0', color: '#333' }}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!health && !error && <p style={{ color: '#999' }}>Checking…</p>}
    </section>
  );
}
