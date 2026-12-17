import 'server-only';

export function backendFetch(path: string, options: RequestInit = {}) {
  const baseUrl = (process.env.BACKEND_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  return fetch(`${baseUrl}${path}`, {
    ...options,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
}
