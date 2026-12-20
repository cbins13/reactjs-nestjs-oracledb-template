export const SUPER_ADMIN_ROLE = 'super-admin';

export type Access = { roles: string[]; permissions: string[] };

/** Mirrors the backend PermissionsGuard: super-admin passes, otherwise every permission is required. */
export function can(access: Access, ...required: string[]): boolean {
  return access.roles.includes(SUPER_ADMIN_ROLE) || required.every((p) => access.permissions.includes(p));
}
