import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  adminApi,
  type ModuleCategoryRow,
  type ModuleRow,
  type Status,
} from '../admin/api'

type ModuleFormState = {
  code: string
  name: string
  route: string
  status: Status
  moduleCategoryId: string
}

const defaultForm: ModuleFormState = {
  code: '',
  name: '',
  route: '',
  status: 'ACTIVE',
  moduleCategoryId: '',
}

export function ModulesPage() {
  const [rows, setRows] = useState<ModuleRow[]>([])
  const [categories, setCategories] = useState<ModuleCategoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState<ModuleFormState>(defaultForm)

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ id: c.id, label: `${c.code} - ${c.name}` })),
    [categories],
  )

  async function load(): Promise<void> {
    setLoading(true)
    setError(null)
    try {
      const [modules, moduleCategories] = await Promise.all([
        adminApi.listModules(),
        adminApi.listModuleCategories(),
      ])
      setRows(modules)
      setCategories(moduleCategories)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load modules')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function startEdit(row: ModuleRow): void {
    setEditId(row.id)
    setForm({
      code: row.code,
      name: row.name,
      route: row.route ?? '',
      status: row.status,
      moduleCategoryId: row.moduleCategoryId ? String(row.moduleCategoryId) : '',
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
        route: form.route || null,
        status: form.status,
        moduleCategoryId: form.moduleCategoryId ? Number(form.moduleCategoryId) : null,
      }
      if (editId === null) {
        await adminApi.createModule(payload)
      } else {
        await adminApi.updateModule(editId, payload)
      }
      resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save module')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(id: number): Promise<void> {
    if (!window.confirm('Delete this module?')) return
    setError(null)
    try {
      await adminApi.deleteModule(id)
      if (editId === id) resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete module')
    }
  }

  return (
    <main className="page">
      <h1>Modules</h1>
      <p className="muted">CRUD for modules with module category linking.</p>

      <section className="card">
        <h2>{editId === null ? 'Create Module' : `Edit Module #${editId}`}</h2>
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
            Route
            <input
              value={form.route}
              onChange={(e) => setForm((f) => ({ ...f, route: e.target.value }))}
            />
          </label>

          <label>
            Module Category
            <select
              value={form.moduleCategoryId}
              onChange={(e) =>
                setForm((f) => ({ ...f, moduleCategoryId: e.target.value }))
              }
            >
              <option value="">None</option>
              {categoryOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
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
                <th>Route</th>
                <th>Category</th>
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
                  <td>{r.route ?? '—'}</td>
                  <td>{r.moduleCategoryCode ?? '—'}</td>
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
