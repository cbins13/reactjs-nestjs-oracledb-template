import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../auth/api'
import { useAuth } from '../auth/AuthContext'

type Profile = Record<string, unknown>

export function TestPage() {
  const { payload, logout } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setProfileError(null)
      try {
        const res = await apiFetch('/auth/profile')
        if (!res.ok) {
          throw new Error(`Profile ${res.status}`)
        }
        const data = (await res.json()) as Profile
        if (!cancelled) setProfile(data)
      } catch (e) {
        if (!cancelled) {
          setProfileError(e instanceof Error ? e.message : 'Failed to load profile')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [payload?.sub])

  return (
    <main className="page">
      <h1>Authenticated test page</h1>
      <p>
        Roles from JWT (also in <code>USER_ROLE</code> / <code>ROLE</code> on the
        server):{' '}
        <strong>{payload?.roles?.length ? payload.roles.join(', ') : 'none'}</strong>
      </p>

      <section className="card">
        <h2>JWT payload (client decode)</h2>
        <pre className="code-block">{JSON.stringify(payload, null, 2)}</pre>
      </section>

      <section className="card">
        <h2>
          <code>GET /auth/profile</code>
        </h2>
        {loading ? <p className="muted">Loading…</p> : null}
        {profileError ? <p className="error">{profileError}</p> : null}
        {!loading && !profileError && profile ? (
          <pre className="code-block">{JSON.stringify(profile, null, 2)}</pre>
        ) : null}
      </section>

      <p>
        <button type="button" className="btn btn-secondary" onClick={() => logout()}>
          Log out (clears refresh session on server)
        </button>{' '}
        <Link to="/">Home</Link>
      </p>
    </main>
  )
}
