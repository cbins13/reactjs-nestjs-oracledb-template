import { useEffect, useState, type FormEvent } from 'react'
import { adminApi, type ModuleCategoryRow, type Status } from '../admin/api'

type CategoryFormState = {
  code: string
  name: string
  sortOrder: string
  status: Status
}

const defaultForm: CategoryFormState = {
  code: '',
  name: '',
  sortOrder: '1',
  status: 'ACTIVE',
}

export function ModuleCategoriesPage() {
  const [rows, setRows] = useState<ModuleCategoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState<CategoryFormState>(defaultForm)

  async function load(): Promise<void> {
    setLoading(true)
    setError(null)
    try {
      setRows(await adminApi.listModuleCategories())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load module categories')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function startEdit(row: ModuleCategoryRow): void {
    setEditId(row.id)
    setForm({
      code: row.code,
      name: row.name,
      sortOrder: String(row.sortOrder),
      status: row.status,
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
      const payload = {
        code: form.code,
        name: form.name,
        sortOrder: Number(form.sortOrder),
        status: form.status,
      }
      if (editId === null) {
        await adminApi.createModuleCategory(payload)
      } else {
        await adminApi.updateModuleCategory(editId, payload)
      }
      resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save module category')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(id: number): Promise<void> {
    if (!window.confirm('Delete this module category?')) return
    setError(null)
    try {
      await adminApi.deleteModuleCategory(id)
      if (editId === id) resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete module category')
    }
  }

  return (
    <main className="page">
      <h1>Module Categories</h1>
      <p className="muted">CRUD for module category table and API routes.</p>

      <section className="card">
        <h2>{editId === null ? 'Create Module Category' : `Edit Category #${editId}`}</h2>
        <form className="form" onSubmit={(e) => void onSubmit(e)}>
          <label>
            Code
            <input
              required
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            />
          </label>

          <label>
            Name
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </label>

          <label>
            Sort Order
            <input
              required
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
            />
          </label>

          <label>
            Status
            <select
              value={form.status}
              onChange={(e) =>
                setForm((f) => ({ ...f, status: e.target.value as Status }))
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
              <button className="btn btn-secondary" type="button" onClick={resetForm}>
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
                <th>Code</th>
                <th>Name</th>
                <th>Sort Order</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td>{r.code}</td>
                  <td>{r.name}</td>
                  <td>{r.sortOrder}</td>
                  <td>{r.status}</td>
                  <td>
                    <button className="btn btn-secondary" onClick={() => startEdit(r)}>
                      Edit
                    </button>{' '}
                    <button className="btn" onClick={() => void onDelete(r.id)}>
                      Delete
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
