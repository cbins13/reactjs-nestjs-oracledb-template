import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, type Status, type UserRow } from '../admin/api'

type UserFormState = {
  username: string
  password: string
  displayName: string
  userStatus: Status
}

const defaultForm: UserFormState = {
  username: '',
  password: '',
  displayName: '',
  userStatus: 'ACTIVE',
}

export function UsersPage() {
  const [rows, setRows] = useState<UserRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<UserFormState>(defaultForm)
  const [editId, setEditId] = useState<number | null>(null)

  const title = useMemo(
    () => (editId === null ? 'Create User' : `Edit User #${editId}`),
    [editId],
  )

  async function load(): Promise<void> {
    setLoading(true)
    setError(null)
    try {
      const data = await adminApi.listUsers()
      setRows(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function startEdit(user: UserRow): void {
    setEditId(user.id)
    setForm({
      username: user.username,
      password: '',
      displayName: user.displayName ?? '',
      userStatus: (user.userStatus as Status | null) ?? 'ACTIVE',
    })
  }

  function resetForm(): void {
    setEditId(null)
    setForm(defaultForm)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (editId === null) {
        await adminApi.createUser({
          username: form.username,
          password: form.password,
          displayName: form.displayName || null,
          userStatus: form.userStatus,
        })
      } else {
        await adminApi.updateUser(editId, {
          username: form.username,
          password: form.password || undefined,
          displayName: form.displayName || null,
          userStatus: form.userStatus,
        })
      }
      resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save user')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(id: number): Promise<void> {
    const ok = window.confirm('Delete this user?')
    if (!ok) return
    setError(null)
    try {
      await adminApi.deleteUser(id)
      if (editId === id) resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete user')
    }
  }

  return (
    <main className="page">
      <h1>Users</h1>
      <p className="muted">CRUD for users table and endpoint validation.</p>

      <section className="card">
        <h2>{title}</h2>
        <form className="form" onSubmit={(e) => void onSubmit(e)}>
          <label>
            Username
            <input
              required
              value={form.username}
              onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
            />
          </label>

          <label>
            Password {editId !== null ? '(leave blank to keep current)' : ''}
            <input
              required={editId === null}
              type="password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
          </label>

          <label>
            Display Name
            <input
              value={form.displayName}
              onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
            />
          </label>

          <label>
            Status
            <select
              value={form.userStatus}
              onChange={(e) =>
                setForm((f) => ({ ...f, userStatus: e.target.value as Status }))
              }
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </label>

          <div>
            <button className="btn" type="submit" disabled={saving}>
              {saving ? 'Saving...' : editId === null ? 'Create' : 'Update'}
            </button>{' '}
            {editId !== null ? (
              <button
                className="btn btn-secondary"
                type="button"
                onClick={resetForm}
              >
                Cancel
              </button>
            ) : null}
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
                <th>ID</th>
                <th>Username</th>
                <th>Display Name</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u: UserRow) => (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>{u.username}</td>
                  <td>{u.displayName ?? '—'}</td>
                  <td>{u.userStatus ?? '—'}</td>
                  <td>
                    <button className="btn btn-secondary" onClick={() => startEdit(u)}>
                      Edit
                    </button>{' '}
                    <button className="btn" onClick={() => void onDelete(u.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <p>
        <Link to="/test">← Test page</Link>
      </p>
    </main>
  )
}
