/** Value stored in MODEL_TYPE for rows that point at USERS. */
export const USER_MODEL_TYPE = 'User';
/** AUDITABLE_TYPE used for role changes. */
export const ROLE_AUDIT_TYPE = 'Role';
export const SUPER_ADMIN_ROLE = 'super-admin';
export const PERMISSIONS_KEY = 'requiredPermissions';
/** Guard name every seeded role and permission uses. */
export const GUARD_NAME = 'api';
/** Seeded roles that cannot be renamed or deleted. super-admin's permissions are also fixed. */
export const PROTECTED_ROLES = [SUPER_ADMIN_ROLE, 'admin', 'user'];
