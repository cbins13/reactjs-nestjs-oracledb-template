import 'server-only';

export function backendUrl(path: string) {
  const baseUrl = (process.env.BACKEND_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  return `${baseUrl}${path}`;
}

export function backendFetch(path: string, options: RequestInit = {}) {
  return fetch(backendUrl(path), {
    ...options,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
}
