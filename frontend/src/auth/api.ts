export type ApiAuthConfig = {
  getToken: () => string | null
  setToken: (token: string | null) => void
  onUnauthorized: () => void
}

let authConfig: ApiAuthConfig | null = null

export function configureApiAuth(config: ApiAuthConfig): void {
  authConfig = config
}

// Baked in at build time by Vite from frontend/.env (VITE_API_BASE=/api).
// Both dev (Vite proxy /api → localhost:3000) and prod (nginx /api/ block)
// route /api/* to the NestJS backend, so dev and prod behave identically.
export const API_BASE: string = import.meta.env.VITE_API_BASE ?? ''

/** Prepend API_BASE to a bare path string. Absolute URLs are returned unchanged. */
function prefixPath(input: RequestInfo | URL): RequestInfo | URL {
  if (typeof input === 'string' && input.startsWith('/')) {
    return `${API_BASE}${input}`
  }
  return input
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.pathname + input.search
  return input.url
}

function shouldAttemptRefreshOn401(url: string): boolean {
  if (url.includes('/auth/login')) return false
  if (url.includes('/auth/refresh')) return false
  return true
}

async function postRefresh(): Promise<string | null> {
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  })
  if (!res.ok) return null
  const data = (await res.json()) as { access_token?: string }
  return data.access_token ?? null
}

/**
 * Authenticated fetch: prepends API_BASE to bare paths, attaches Bearer token,
 * and retries once after a silent token refresh on 401.
 */
export async function apiFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  isRetry = false,
): Promise<Response> {
  const cfg = authConfig
  if (!cfg) {
    throw new Error('configureApiAuth must be called before apiFetch')
  }

  const prefixed = prefixPath(input)
  const url = requestUrl(prefixed)
  const headers = new Headers(init?.headers)
  const token = cfg.getToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(prefixed, {
    ...init,
    headers,
    credentials: 'include',
  })

  if (res.status === 401 && !isRetry && shouldAttemptRefreshOn401(url)) {
    const newToken = await postRefresh()
    if (newToken) {
      cfg.setToken(newToken)
      return apiFetch(input, init, true)
    }
    cfg.onUnauthorized()
  }

  return res
}
