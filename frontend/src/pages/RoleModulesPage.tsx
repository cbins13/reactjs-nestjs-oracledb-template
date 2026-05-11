import { useEffect, useState, type FormEvent } from 'react'
import {
  adminApi,
  type Ctrl,
  type ModuleRow,
  type RoleModuleRow,
  type RoleRow,
} from '../admin/api'

type AssignFormState = {
  roleId: string
  moduleId: string
  ctrls: Ctrl[]
}

const defaultForm: AssignFormState = {
  roleId: '',
  moduleId: '',
  ctrls: ['VIEW'],
}

const ctrlOptions: Ctrl[] = ['VIEW', 'CREATE', 'EDIT', 'DELETE']

function rowKey(roleId: number, moduleId: number): string {
  return `${roleId}-${moduleId}`
}

function parseCtrlCsv(raw: string): Ctrl[] {
  const found = new Set<Ctrl>()
  for (const token of raw.split(',')) {
    const value = token.trim().toUpperCase() as Ctrl
    if (ctrlOptions.includes(value)) {
      found.add(value)
    }
  }
  return ctrlOptions.filter((ctrl) => found.has(ctrl))
}

function toCtrlCsv(ctrls: Ctrl[]): string {
  const selected = new Set<Ctrl>(ctrls)
  return ctrlOptions.filter((ctrl) => selected.has(ctrl)).join(',')
}

export function RoleModulesPage() {
  const [rows, setRows] = useState<RoleModuleRow[]>([])
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [modules, setModules] = useState<ModuleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingRowKey, setSavingRowKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<AssignFormState>(defaultForm)
  const [ctrlDrafts, setCtrlDrafts] = useState<Record<string, Ctrl[]>>({})

  async function load(): Promise<void> {
    setLoading(true)
    setError(null)
    try {
      const [roleModules, roleList, moduleList] = await Promise.all([
        adminApi.listRoleModules(),
        adminApi.listRoles(),
        adminApi.listModules(),
      ])
      setRows(roleModules)
      setRoles(roleList)
      setModules(moduleList)
      setCtrlDrafts({})
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load role modules')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!form.roleId || !form.moduleId) {
      setError('Select both role and module')
      return
    }
    if (form.ctrls.length === 0) {
      setError('Select at least one control')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await adminApi.assignRoleModule({
        roleId: Number(form.roleId),
        moduleId: Number(form.moduleId),
        ctrl: toCtrlCsv(form.ctrls),
      })
      setForm(defaultForm)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to assign role module')
    } finally {
      setSaving(false)
    }
  }

  function getDraftCtrls(row: RoleModuleRow): Ctrl[] {
    const key = rowKey(row.roleId, row.moduleId)
    return ctrlDrafts[key] ?? parseCtrlCsv(row.ctrl)
  }

  function isDirty(row: RoleModuleRow): boolean {
    return toCtrlCsv(getDraftCtrls(row)) !== toCtrlCsv(parseCtrlCsv(row.ctrl))
  }

  function onToggleCtrl(row: RoleModuleRow, ctrl: Ctrl, checked: boolean): void {
    const key = rowKey(row.roleId, row.moduleId)
    setCtrlDrafts((prev) => {
      const current = prev[key] ?? parseCtrlCsv(row.ctrl)
      const next = checked
        ? ctrlOptions.filter((option) => current.includes(option) || option === ctrl)
        : current.filter((option) => option !== ctrl)
      return { ...prev, [key]: next }
    })
  }

  async function onSaveCtrl(row: RoleModuleRow): Promise<void> {
    const key = rowKey(row.roleId, row.moduleId)
    const draftCtrls = getDraftCtrls(row)
    if (draftCtrls.length === 0) {
      setError('Select at least one control before saving')
      return
    }

    setError(null)
    setSavingRowKey(key)
    try {
      const updated = await adminApi.updateRoleModule(
        row.roleId,
        row.moduleId,
        toCtrlCsv(draftCtrls),
      )
      setRows((prev) =>
        prev.map((item) =>
          item.roleId === row.roleId && item.moduleId === row.moduleId
            ? { ...item, ctrl: updated.ctrl, updatedOn: updated.updatedOn }
            : item,
        ),
      )
      setCtrlDrafts((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update role module')
    } finally {
      setSavingRowKey(null)
    }
  }

  async function onRevoke(roleId: number, moduleId: number): Promise<void> {
    if (!window.confirm('Revoke this role module assignment?')) return
    setError(null)
    try {
      await adminApi.revokeRoleModule(roleId, moduleId)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to revoke role module')
    }
  }

  return (
    <main className="page">
      <h1>Role Modules</h1>
      <p className="muted">Assign, update control, and revoke role-module mappings.</p>

      <section className="card">
        <h2>Assign Module Permission to Role</h2>
        <form className="form" onSubmit={(e) => void onSubmit(e)}>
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

          <label>
            Module
            <select
              value={form.moduleId}
              onChange={(e) =>
                setForm((f) => ({ ...f, moduleId: e.target.value }))
              }
            >
              <option value="">Select module</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code}
                </option>
              ))}
            </select>
          </label>

          <label>
            Control
            <div className="checkbox-grid">
              {ctrlOptions.map((c) => (
                <label key={c} className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={form.ctrls.includes(c)}
                    onChange={(e) =>
                      setForm((prev) => {
                        const next = e.target.checked
                          ? ctrlOptions.filter(
                              (option) =>
                                prev.ctrls.includes(option) || option === c,
                            )
                          : prev.ctrls.filter((option) => option !== c)
                        return { ...prev, ctrls: next }
                      })
                    }
                  />
                  {c}
                </label>
              ))}
            </div>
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
                <th>Role</th>
                <th>Module</th>
                <th>Ctrl</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.roleId}-${r.moduleId}`}>
                  <td>{r.roleCode ?? `${r.roleId}`}</td>
                  <td>{r.moduleCode ?? `${r.moduleId}`}</td>
                  <td>
                    <div className="muted">Current: {toCtrlCsv(parseCtrlCsv(r.ctrl)) || '—'}</div>
                    <div className="checkbox-grid">
                      {ctrlOptions.map((c) => (
                        <label key={c} className="checkbox-inline">
                          <input
                            type="checkbox"
                            checked={getDraftCtrls(r).includes(c)}
                            onChange={(e) => onToggleCtrl(r, c, e.target.checked)}
                          />
                          {c}
                        </label>
                      ))}
                    </div>
                  </td>
                  <td>
                    {isDirty(r) ? (
                      <button
                        className="btn-secondary"
                        disabled={savingRowKey === rowKey(r.roleId, r.moduleId)}
                        onClick={() => void onSaveCtrl(r)}
                      >
                        {savingRowKey === rowKey(r.roleId, r.moduleId)
                          ? 'Saving...'
                          : 'Save'}
                      </button>
                    ) : null}
                    <button
                      className="btn"
                      disabled={savingRowKey === rowKey(r.roleId, r.moduleId)}
                      onClick={() => void onRevoke(r.roleId, r.moduleId)}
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
