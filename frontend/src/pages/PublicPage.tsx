import { Link } from 'react-router-dom'

export function PublicPage() {
  return (
    <main className="page">
      <h1>Public page</h1>
      <p>
        This app talks to <strong>backend-api-library</strong> through the Vite dev
        proxy (<code>/auth</code>, <code>/users</code> → <code>localhost:3000</code>
        ) so the refresh-token cookie stays same-origin.
      </p>
      <ul>
        <li>
          <Link to="/login">Login</Link> — get an access token
        </li>
        <li>
          <Link to="/test">Test page</Link> — requires a valid JWT
        </li>
        <li>
          <Link to="/users">Users list</Link> — link only shown in the nav when your
          JWT includes the <code>ADMINISTRATOR</code> role (frontend gate)
        </li>
      </ul>
    </main>
  )
}
