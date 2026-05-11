import { useEffect, useState, type FormEvent } from 'react'
import { adminApi, type RoleRow, type UserRoleRow, type UserRow } from '../admin/api'

type AssignFormState = {
  userId: string
  roleId: string
}

const defaultForm: AssignFormState = {
  userId: '',
  roleId: '',
}

export function UserRolesPage() {
  const [rows, setRows] = useState<UserRoleRow[]>([])
  const [users, setUsers] = useState<UserRow[]>([])
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<AssignFormState>(defaultForm)

  async function load(): Promise<void> {
    setLoading(true)
    setError(null)
    try {
      const [userRoles, userList, roleList] = await Promise.all([
        adminApi.listUserRoles(),
        adminApi.listUsers(),
        adminApi.listRoles(),
      ])
      setRows(userRoles)
      setUsers(userList)
      setRoles(roleList)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load user roles')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!form.userId || !form.roleId) {
      setError('Select both user and role')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await adminApi.assignUserRole({
        userId: Number(form.userId),
        roleId: Number(form.roleId),
      })
      setForm(defaultForm)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to assign user role')
    } finally {
      setSaving(false)
    }
  }

  async function onRevoke(userId: number, roleId: number): Promise<void> {
    if (!window.confirm('Revoke this user role assignment?')) return
    setError(null)
    try {
      await adminApi.revokeUserRole(userId, roleId)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to revoke user role')
    }
  }

  return (
    <main className="page">
      <h1>User Roles</h1>
      <p className="muted">Assignment and revoke workflow for user-role mappings.</p>

      <section className="card">
        <h2>Assign Role to User</h2>
        <form className="form" onSubmit={(e) => void onSubmit(e)}>
          <label>
            User
            <select
              value={form.userId}
              onChange={(e) => setForm((f) => ({ ...f, userId: e.target.value }))}
            >
              <option value="">Select user</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.username}
                </option>
              ))}
            </select>
          </label>

          <label>
            Role
            <select
              value={form.roleId}
              onChange={(e) => setForm((f) => ({ ...f, roleId: e.target.value }))}
            >
              <option value="">Select role</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code}
                </option>
              ))}
            </select>
          </label>

          <div>
            <button className="btn" type="submit" disabled={saving}>
              {saving ? 'Assigning...' : 'Assign'}
            </button>
          </div>
        </form>
      </section>

      {loading ? <p>Loading...</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {!loading ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>User ID</th>
                <th>Username</th>
                <th>Role ID</th>
                <th>Role Code</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.userId}-${r.roleId}`}>
                  <td>{r.userId}</td>
                  <td>{r.username ?? '—'}</td>
                  <td>{r.roleId}</td>
                  <td>{r.roleCode ?? '—'}</td>
                  <td>
                    <button
                      className="btn"
                      onClick={() => void onRevoke(r.userId, r.roleId)}
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </main>
  )
}
