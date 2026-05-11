import { useEffect, useState, type FormEvent } from 'react'
import { adminApi, type PersonRow } from '../admin/api'

type PersonFormState = {
  name: string
  age: string
  height: string
}

const defaultForm: PersonFormState = {
  name: '',
  age: '',
  height: '',
}

export function PersonsPage() {
  const [rows, setRows] = useState<PersonRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState<PersonFormState>(defaultForm)

  async function load(): Promise<void> {
    setLoading(true)
    setError(null)
    try {
      setRows(await adminApi.listPersons())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load persons')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function startEdit(row: PersonRow): void {
    setEditId(row.id)
    setForm({
      name: row.name,
      age: row.age === null ? '' : String(row.age),
      height: row.height === null ? '' : String(row.height),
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
        name: form.name,
        age: form.age === '' ? null : Number(form.age),
        height: form.height === '' ? null : Number(form.height),
      }
      if (editId === null) {
        await adminApi.createPerson(payload)
      } else {
        await adminApi.updatePerson(editId, payload)
      }
      resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save person')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(id: number): Promise<void> {
    if (!window.confirm('Delete this person?')) return
    setError(null)
    try {
      await adminApi.deletePerson(id)
      if (editId === id) resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete person')
    }
  }

  return (
    <main className="page">
      <h1>Persons</h1>
      <p className="muted">CRUD for person endpoint and table.</p>

      <section className="card">
        <h2>{editId === null ? 'Create Person' : `Edit Person #${editId}`}</h2>
        <form className="form" onSubmit={(e) => void onSubmit(e)}>
          <label>
            Name
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </label>

          <label>
            Age
            <input
              type="number"
              value={form.age}
              onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
            />
          </label>

          <label>
            Height
            <input
              type="number"
              step="0.01"
              value={form.height}
              onChange={(e) => setForm((f) => ({ ...f, height: e.target.value }))}
            />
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
                <th>Name</th>
                <th>Age</th>
                <th>Height</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td>{r.name}</td>
                  <td>{r.age ?? '—'}</td>
                  <td>{r.height ?? '—'}</td>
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
