import 'server-only';
import { headers } from 'next/headers';

export function backendUrl(path: string) {
  const baseUrl = (process.env.BACKEND_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  return `${baseUrl}${path}`;
}

/**
 * The browser's address as nginx saw it (nginx overwrites X-Real-IP on every request).
 * Undefined outside a request, or when Next.js is reached without nginx in front.
 */
async function clientIp(): Promise<string | undefined> {
  try {
    return (await headers()).get('x-real-ip')?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export async function backendFetch(path: string, options: RequestInit = {}) {
  const requestHeaders = new Headers(options.headers);
  // Lets the API record the real client in its audit log; it trusts this header from loopback only.
  const ip = await clientIp();
  if (ip) requestHeaders.set('X-Forwarded-For', ip);
  return fetch(backendUrl(path), {
    ...options,
    headers: requestHeaders,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
}
