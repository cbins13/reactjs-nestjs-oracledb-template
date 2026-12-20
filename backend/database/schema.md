# Oracle schema

Baseline: the [setup SQL](setup/02_create_tables.sql) creates `USERS`. Everything after it is a TypeORM migration, built in steps from the [drawSQL template](../schema_template/drawSQL-mysql-export-2026-12-20.sql) (access control, organizations, system, auth extras; the music tables are out of scope). The [legacy-table migration](../src/database/migrations/1797465600000-DropLegacyAuthorizationTables.ts) removes the retired tables from existing schemas.

Naming follows this project, not the template: upper-case names, `CREATEDON`/`UPDATEDON` instead of `created_at`/`updated_at`, and `NVARCHAR2` for text.

## Applied

Step 1: [CreateOrganizations](../src/database/migrations/1797552000000-CreateOrganizations.ts)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : "has"
    ORGANIZATIONS {
        CHAR26 ID PK "ULID"
        NVARCHAR2(255) NAME
        NVARCHAR2(255) SLUG UK
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
    USERS {
        NUMBER ID PK "Identity"
        CHAR26 ORGANIZATION_ID FK "NOT NULL, indexed"
        VARCHAR2(36) PUBLIC_ID UK "UUID, nullable"
        NVARCHAR2(255) USERNAME UK "Login"
        NVARCHAR2(255) EMAIL UK "Nullable, not used for login yet"
        NVARCHAR2(255) PASSWORD "Bcrypt hash"
        NVARCHAR2(255) DISPLAYNAME
        NVARCHAR2(20) USERSTATUS
        NUMBER ARCHIVED "Default 0"
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
```

- `ORGANIZATIONS` holds a seeded default row (`ID` = `00000000000000000000000001`, slug `default`). Existing users are assigned to it.
- `USERS.EMAIL` is nullable, unlike the template, so existing accounts are not given invented addresses. Oracle unique constraints allow multiple NULLs.
- `CREATEDON` and `UPDATEDON` use `TIMESTAMP WITH LOCAL TIME ZONE` and default to `SYSTIMESTAMP`. TypeORM tracks migration history in `TYPEORM_MIGRATIONS`.

Step 2: [CreateAccessControl](../src/database/migrations/1797638400000-CreateAccessControl.ts)

```mermaid
erDiagram
    ROLES ||--o{ ROLE_HAS_PERMISSIONS : "grants"
    PERMISSIONS ||--o{ ROLE_HAS_PERMISSIONS : "granted by"
    ROLES ||--o{ MODEL_HAS_ROLES : "assigned via"
    PERMISSIONS ||--o{ MODEL_HAS_PERMISSIONS : "assigned via"
    USERS }o..o{ MODEL_HAS_ROLES : "MODEL_TYPE=User, no FK"
    USERS }o..o{ MODEL_HAS_PERMISSIONS : "MODEL_TYPE=User, no FK"
    PERMISSIONS {
        NUMBER ID PK "Identity"
        NVARCHAR2(255) NAME "UK with GUARD_NAME"
        NVARCHAR2(255) GUARD_NAME
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
    ROLES {
        NUMBER ID PK "Identity"
        NVARCHAR2(255) NAME "UK with GUARD_NAME"
        NVARCHAR2(255) GUARD_NAME
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
    MODEL_HAS_PERMISSIONS {
        NUMBER PERMISSION_ID PK, FK
        NVARCHAR2(255) MODEL_TYPE PK
        NUMBER MODEL_ID PK
    }
    MODEL_HAS_ROLES {
        NUMBER ROLE_ID PK, FK
        NVARCHAR2(255) MODEL_TYPE PK
        NUMBER MODEL_ID PK
    }
    ROLE_HAS_PERMISSIONS {
        NUMBER PERMISSION_ID PK, FK
        NUMBER ROLE_ID PK, FK
    }
```

- Pivots are polymorphic as in the template: `MODEL_TYPE` + `MODEL_ID` point at any model, so there is no foreign key to `USERS`. Users use `MODEL_TYPE` = `User`. Orphaned rows are not prevented by the database when a user is deleted.
- Deviations from the template, following Spatie's own migration: each pivot has a composite primary key, and the foreign keys to `ROLES` and `PERMISSIONS` use `ON DELETE CASCADE`. Indexes on `(MODEL_ID, MODEL_TYPE)` match the template.
- Seed data (guard `api`): permissions `users.manage`, `roles.manage`, `organizations.manage`, `settings.manage`, and `audits.view` (added by the [AddAuditsViewPermission](../src/database/migrations/1797897600000-AddAuditsViewPermission.ts) migration, super-admin only). Roles `super-admin` (all permissions), `admin` (`users.manage`) and `user` (none). The seeded `admin` user has `super-admin` and `user` has `user`.

Step 3: [CreateAuthExtras](../src/database/migrations/1797724800000-CreateAuthExtras.ts)

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKEN : "has sessions"
    USERS |o--o{ USERS : "invited by"
    USERS {
        NUMBER ID PK
        NUMBER INVITED_BY_ID FK "Self reference, ON DELETE SET NULL"
        NVARCHAR2(255) AVATAR "Nullable"
        CLOB PREFERENCES "Nullable, JSON text"
        VARCHAR2(100) REMEMBER_TOKEN "Nullable, secret"
        VARCHAR2(36) INVITATION_TOKEN "Nullable, secret, indexed"
        TIMESTAMP INVITED_AT "Nullable"
        TIMESTAMP INVITATION_ACCEPTED_AT "Nullable"
        NVARCHAR2(255) SSO_PROVIDER "Nullable, UK with SSO_ID"
        NVARCHAR2(255) SSO_ID "Nullable, indexed"
        CLOB TWO_FACTOR_SECRET "Nullable, secret"
        CLOB TWO_FACTOR_RECOVERY_CODES "Nullable, secret"
        TIMESTAMP TWO_FACTOR_CONFIRMED_AT "Nullable"
    }
    REFRESH_TOKEN {
        NUMBER ID PK "Identity"
        NUMBER USER_ID FK "ON DELETE CASCADE, indexed"
        VARCHAR2(64) TOKEN_HASH UK "SHA-256 hex of the opaque token"
        TIMESTAMP EXPIRES_AT
        TIMESTAMP CREATEDON
    }
```

The diagram shows only the columns this step adds to `USERS`; the others are in the step 1 diagram.

- All new `USERS` columns are nullable. `(SSO_PROVIDER, SSO_ID)` is unique.
- The secret columns (`REMEMBER_TOKEN`, `INVITATION_TOKEN`, `TWO_FACTOR_SECRET`, `TWO_FACTOR_RECOVERY_CODES`) are not selected by default and are excluded from API responses. Encrypt the two-factor values in the app before storing them.
- Left out of the template: `SUBSONIC_API_KEY` and `SUBSONIC_API_KEY_HASH`, which belong to the music app.
- Deviation: `INVITED_BY_ID` uses `ON DELETE SET NULL`, so deleting an inviter does not fail on the users they invited. The template has a plain foreign key.
- `REFRESH_TOKEN` is not in the template. It backs the JWT refresh flow. Only the hash of each token is stored, and a refresh rotates the token.
- This step is schema only. Invitation, SSO and two-factor flows are not implemented yet; refresh and logout are.

Step 4: [CreateSystemTables](../src/database/migrations/1797811200000-CreateSystemTables.ts)

```mermaid
erDiagram
    SETTINGS {
        NVARCHAR2(255) KEY PK
        CLOB VALUE "Nullable"
    }
    AUDITS {
        NUMBER ID PK "Identity"
        NVARCHAR2(255) USER_TYPE "Nullable, e.g. User"
        NUMBER USER_ID "Nullable, no FK"
        NVARCHAR2(255) EVENT
        NVARCHAR2(255) AUDITABLE_TYPE "Indexed with AUDITABLE_ID"
        NVARCHAR2(255) AUDITABLE_ID
        CLOB OLD_VALUES "Nullable, JSON text"
        CLOB NEW_VALUES "Nullable, JSON text"
        CLOB URL "Nullable"
        VARCHAR2(45) IP_ADDRESS "Nullable"
        NVARCHAR2(1023) USER_AGENT "Nullable"
        NVARCHAR2(255) TAGS "Nullable"
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
```

Neither table has foreign keys.

- `AUDITS` is polymorphic like the access-control pivots: `USER_TYPE` + `USER_ID` say who acted and `AUDITABLE_TYPE` + `AUDITABLE_ID` say what changed, so audit rows survive deleting either record. It is indexed on `(USER_ID, USER_TYPE)` as in the template, and on `(AUDITABLE_TYPE, AUDITABLE_ID)` for one record's history, which the template lacks.
- Deviation: `SETTINGS.VALUE` is nullable because Oracle stores an empty string as NULL, so a blank setting reads back as null.
- Deviation: `AUDITS` uses `CREATEDON` and `UPDATEDON` like the other tables.
- `SettingsService` and `AuditsService` exist. The app records these `AUDITS` rows for `AUDITABLE_TYPE` = `User`:
  - `created`, `updated` and `deleted` for user changes. The values hold only `USERNAME`, `EMAIL`, `DISPLAYNAME`, `USERSTATUS`, `ARCHIVED` and `ORGANIZATION_ID`, and `updated` stores just the fields that changed. A password change is recorded as `passwordChanged: true`, never the hash.
  - `login`, `login_failed` (reason `bad_password`, `archived` or `inactive`) and `logout`, tagged `auth`. Failed logins for unknown usernames are not recorded.
  - `USER_ID` is the signed-in user who made the change, or the user themselves for `login` events.

Step 5: [CreateEmployees](../src/database/migrations/1798070400000-CreateEmployees.ts)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ EMPLOYEES : "employs"
    EMPLOYEES {
        NUMBER ID PK "Identity"
        CHAR26 ORGANIZATION_ID FK "NOT NULL, UK with EMPLOYEE_NO"
        NVARCHAR2(50) EMPLOYEE_NO "UK with ORGANIZATION_ID"
        NVARCHAR2(255) NAME
        NVARCHAR2(255) DEPARTMENT "Nullable"
        NVARCHAR2(20) STATUS "ACTIVE or INACTIVE"
        DATE HIRED_ON
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
```

- `ORGANIZATION_ID` decides who sees a record: the API only returns employees of the signed-in user's organization.
- `(ORGANIZATION_ID, EMPLOYEE_NO)` is unique, so organizations can reuse each other's numbers. The same index covers the foreign key.
- Employee changes are recorded in `AUDITS` with `AUDITABLE_TYPE` = `Employee`.
- The [AddEmployeePermissions](../src/database/migrations/1797984000000-AddEmployeePermissions.ts) migration seeds permissions `employees.view`, `employees.create`, `employees.update` and `employees.delete`, all granted to `super-admin`, and the roles `employee-viewer` (`employees.view`) and `employee-admin` (all four).

The four steps planned from the template are applied; step 5 is not part of the template. The music tables in the template are not part of this schema.
