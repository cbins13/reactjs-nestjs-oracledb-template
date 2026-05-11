import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function Navbar() {
  const { token, payload, logout, hasRole } = useAuth()
  const navigate = useNavigate()

  return (
    <header className="navbar">
      <nav className="nav-inner">
        <Link to="/" className="brand">
          API test client
        </Link>
        <div className="nav-links">
          <Link to="/">Public</Link>
          <Link to="/login">Login</Link>
          <Link to="/test">Test</Link>
          {hasRole('ADMINISTRATOR') ? (
            <>
              <Link to="/users">Users</Link>
              <Link to="/roles">Roles</Link>
              <Link to="/module-categories">Module Categories</Link>
              <Link to="/modules">Modules</Link>
              <Link to="/persons">Persons</Link>
              <Link to="/user-roles">User Roles</Link>
              <Link to="/role-modules">Role Modules</Link>
            </>
          ) : null}
        </div>
        <div className="nav-user">
          {token ? (
            <>
              <span className="muted" title={payload?.username}>
                {payload?.username ?? '…'}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  await logout()
                  navigate('/')
                }}
              >
                Log out
              </button>
            </>
          ) : null}
        </div>
      </nav>
    </header>
  )
}
