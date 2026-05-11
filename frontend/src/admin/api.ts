import { apiFetch } from '../auth/api'

export type Status = 'ACTIVE' | 'INACTIVE'
export type Ctrl = 'VIEW' | 'CREATE' | 'EDIT' | 'DELETE'

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`)
  }
  return (await res.json()) as T
}

async function handleNoContent(res: Response): Promise<void> {
  if (!res.ok && res.status !== 204) {
    throw new Error(`Request failed: ${res.status}`)
  }
}

export type UserRow = {
  id: number
  username: string
  displayName: string | null
  userStatus: Status | null
  archived: number
  createdOn: string
  updatedOn: string | null
}

export type RoleRow = {
  id: number
  code: string
  name: string
  status: Status
  createdOn: string
  updatedOn: string
}

export type PersonRow = {
  id: number
  name: string
  age: number | null
  height: number | null
}

export type ModuleCategoryRow = {
  id: number
  code: string
  name: string
  sortOrder: number
  status: Status
  createdOn: string
  updatedOn: string
}

export type ModuleRow = {
  id: number
  code: string
  name: string
  route: string | null
  status: Status
  moduleCategoryId: number | null
  moduleCategoryCode: string | null
  createdOn: string
  updatedOn: string
}

export type UserRoleRow = {
  userId: number
  roleId: number
  username: string | null
  roleCode: string | null
  createdOn: string
  updatedOn: string
}

export type RoleModuleRow = {
  roleId: number
  moduleId: number
  ctrl: string
  roleCode: string | null
  moduleCode: string | null
  createdOn: string
  updatedOn: string
}

export type CreateUserInput = {
  username: string
  password: string
  displayName?: string | null
  userStatus?: Status
}

export type UpdateUserInput = Partial<CreateUserInput>

export type CreateRoleInput = {
  code: string
  name: string
  status?: Status
}

export type UpdateRoleInput = Partial<CreateRoleInput>

export type CreatePersonInput = {
  name: string
  age?: number | null
  height?: number | null
}

export type UpdatePersonInput = Partial<CreatePersonInput>

export type CreateModuleCategoryInput = {
  code: string
  name: string
  sortOrder?: number
  status?: Status
}

export type UpdateModuleCategoryInput = Partial<CreateModuleCategoryInput>

export type CreateModuleInput = {
  code: string
  name: string
  route?: string | null
  status?: Status
  moduleCategoryId?: number | null
}

export type UpdateModuleInput = Partial<CreateModuleInput>

export type AssignUserRoleInput = {
  userId: number
  roleId: number
}

export type AssignRoleModuleInput = {
  roleId: number
  moduleId: number
  ctrl: string
}

export const adminApi = {
  async listUsers(): Promise<UserRow[]> {
    return parseJson<UserRow[]>(await apiFetch('/users'))
  },
  async createUser(input: CreateUserInput): Promise<UserRow> {
    return parseJson<UserRow>(
      await apiFetch('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async updateUser(id: number, input: UpdateUserInput): Promise<UserRow> {
    return parseJson<UserRow>(
      await apiFetch(`/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async deleteUser(id: number): Promise<void> {
    return handleNoContent(await apiFetch(`/users/${id}`, { method: 'DELETE' }))
  },

  async listRoles(): Promise<RoleRow[]> {
    return parseJson<RoleRow[]>(await apiFetch('/roles'))
  },
  async createRole(input: CreateRoleInput): Promise<RoleRow> {
    return parseJson<RoleRow>(
      await apiFetch('/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async updateRole(id: number, input: UpdateRoleInput): Promise<RoleRow> {
    return parseJson<RoleRow>(
      await apiFetch(`/roles/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async deleteRole(id: number): Promise<void> {
    return handleNoContent(await apiFetch(`/roles/${id}`, { method: 'DELETE' }))
  },

  async listPersons(): Promise<PersonRow[]> {
    return parseJson<PersonRow[]>(await apiFetch('/person'))
  },
  async createPerson(input: CreatePersonInput): Promise<PersonRow> {
    return parseJson<PersonRow>(
      await apiFetch('/person', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async updatePerson(id: number, input: UpdatePersonInput): Promise<PersonRow> {
    return parseJson<PersonRow>(
      await apiFetch(`/person/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async deletePerson(id: number): Promise<void> {
    return handleNoContent(await apiFetch(`/person/${id}`, { method: 'DELETE' }))
  },

  async listModuleCategories(): Promise<ModuleCategoryRow[]> {
    return parseJson<ModuleCategoryRow[]>(await apiFetch('/module-categories'))
  },
  async createModuleCategory(
    input: CreateModuleCategoryInput,
  ): Promise<ModuleCategoryRow> {
    return parseJson<ModuleCategoryRow>(
      await apiFetch('/module-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async updateModuleCategory(
    id: number,
    input: UpdateModuleCategoryInput,
  ): Promise<ModuleCategoryRow> {
    return parseJson<ModuleCategoryRow>(
      await apiFetch(`/module-categories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async deleteModuleCategory(id: number): Promise<void> {
    return handleNoContent(
      await apiFetch(`/module-categories/${id}`, { method: 'DELETE' }),
    )
  },

  async listModules(): Promise<ModuleRow[]> {
    return parseJson<ModuleRow[]>(await apiFetch('/modules'))
  },
  async createModule(input: CreateModuleInput): Promise<ModuleRow> {
    return parseJson<ModuleRow>(
      await apiFetch('/modules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async updateModule(id: number, input: UpdateModuleInput): Promise<ModuleRow> {
    return parseJson<ModuleRow>(
      await apiFetch(`/modules/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async deleteModule(id: number): Promise<void> {
    return handleNoContent(await apiFetch(`/modules/${id}`, { method: 'DELETE' }))
  },

  async listUserRoles(): Promise<UserRoleRow[]> {
    return parseJson<UserRoleRow[]>(await apiFetch('/user-roles'))
  },
  async assignUserRole(input: AssignUserRoleInput): Promise<UserRoleRow> {
    return parseJson<UserRoleRow>(
      await apiFetch('/user-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async revokeUserRole(userId: number, roleId: number): Promise<void> {
    return handleNoContent(
      await apiFetch(`/user-roles/${userId}/${roleId}`, { method: 'DELETE' }),
    )
  },

  async listRoleModules(): Promise<RoleModuleRow[]> {
    return parseJson<RoleModuleRow[]>(await apiFetch('/role-modules'))
  },
  async assignRoleModule(input: AssignRoleModuleInput): Promise<RoleModuleRow> {
    return parseJson<RoleModuleRow>(
      await apiFetch('/role-modules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    )
  },
  async updateRoleModule(
    roleId: number,
    moduleId: number,
    ctrl: string,
  ): Promise<RoleModuleRow> {
    return parseJson<RoleModuleRow>(
      await apiFetch(`/role-modules/${roleId}/${moduleId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ctrl }),
      }),
    )
  },
  async revokeRoleModule(roleId: number, moduleId: number): Promise<void> {
    return handleNoContent(
      await apiFetch(`/role-modules/${roleId}/${moduleId}`, { method: 'DELETE' }),
    )
  },
}
