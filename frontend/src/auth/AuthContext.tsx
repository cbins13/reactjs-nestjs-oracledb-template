import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { configureApiAuth, API_BASE } from './api'
import { decodeJwtPayload, type JwtPayload } from './jwt'

type AuthContextValue = {
  token: string | null
  payload: JwtPayload | null
  isReady: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<boolean>
  hasRole: (role: string) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function postRefresh(): Promise<string | null> {
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  })
  if (!res.ok) return null
  const data = (await res.json()) as { access_token?: string }
  return data.access_token ?? null
}

/** Deduplicate concurrent silent refresh (e.g. React StrictMode double mount). */
let refreshPromise: Promise<string | null> | null = null
function postRefreshDeduped(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = postRefresh().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(null)
  const [payload, setPayload] = useState<JwtPayload | null>(null)
  const [isReady, setIsReady] = useState(false)

  const tokenRef = useRef<string | null>(null)
  useEffect(() => {
    tokenRef.current = token
  }, [token])

  const applyToken = useCallback((t: string | null) => {
    tokenRef.current = t
    setTokenState(t)
    if (t) {
      try {
        setPayload(decodeJwtPayload(t))
      } catch {
        setPayload(null)
      }
    } else {
      setPayload(null)
    }
  }, [])

  const clearAuth = useCallback(() => {
    applyToken(null)
  }, [applyToken])

  useLayoutEffect(() => {
    configureApiAuth({
      getToken: () => tokenRef.current,
      setToken: (t) => applyToken(t),
      onUnauthorized: clearAuth,
    })
  }, [applyToken, clearAuth])

  const refresh = useCallback(async (): Promise<boolean> => {
    const next = await postRefresh()
    if (next) {
      applyToken(next)
      return true
    }
    return false
  }, [applyToken])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const next = await postRefreshDeduped()
      if (!cancelled && next) {
        applyToken(next)
      }
      if (!cancelled) {
        setIsReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [applyToken])

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        throw new Error(text || `Login failed (${res.status})`)
      }
      const data = (await res.json()) as { access_token?: string }
      const accessToken = data.access_token
      if (!accessToken) {
        throw new Error('No access_token in response')
      }
      applyToken(accessToken)
    },
    [applyToken],
  )

  const logout = useCallback(async () => {
    const t = tokenRef.current
    if (t) {
      try {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${t}` },
          credentials: 'include',
        })
      } catch {
        // best effort
      }
    }
    clearAuth()
  }, [clearAuth])

  const hasRole = useCallback(
    (role: string) => payload?.roles?.includes(role) ?? false,
    [payload],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      payload,
      isReady,
      login,
      logout,
      refresh,
      hasRole,
    }),
    [token, payload, isReady, login, logout, refresh, hasRole],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
