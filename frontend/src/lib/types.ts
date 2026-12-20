export type Paged<T> = { items: T[]; total: number; page: number; limit: number };

export type UserRecord = {
  id: number;
  username: string;
  displayname: string;
  email: string | null;
  avatar: string | null;
  userstatus: 'ACTIVE' | 'INACTIVE' | string;
  archived: number;
  roles: string[];
  createdon: string;
  updatedon: string;
};

export type EmployeeRecord = {
  id: number;
  employeeNo: string;
  name: string;
  department: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  hiredOn: string;
};

export type RoleRecord = {
  id: number;
  name: string;
  permissions: string[];
  userCount: number;
  protected: boolean;
  locked: boolean;
  createdon: string;
  updatedon: string;
};

export type PermissionRecord = { id: number; name: string };

export type Profile = {
  id: number;
  username: string;
  displayname: string;
  email: string | null;
  avatar: string | null;
  userstatus: string;
  createdon: string;
  updatedon: string;
  roles: string[];
  permissions: string[];
};

export type AuditRecord = {
  id: number;
  event: string;
  auditableType: string;
  auditableId: string;
  userId: number | null;
  actor: { id: number; username: string; displayname: string } | null;
  oldValues: unknown;
  newValues: unknown;
  url: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  tags: string | null;
  createdon: string;
};

export type AuditFacets = { events: string[]; auditableTypes: string[]; tags: string[] };
