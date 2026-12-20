# How to create a migration

A migration is a file that makes one change to the database. It has two methods:

- `up` makes the change.
- `down` undoes it.

Each database records which migrations it has already run, in the `TYPEORM_MIGRATIONS` table, so each one runs only once. Migrations never run by themselves; you run them with a command.

> **This example is already built in this project.** Use [AddEmployeePermissions](1797984000000-AddEmployeePermissions.ts) as working code to compare with, and change the names when you follow the steps for your own page.

This guide adds the permissions for an **employee records** page:

| Permission | Allows |
|---|---|
| `employees.view` | List and open records |
| `employees.create` | Add records |
| `employees.update` | Edit records |
| `employees.delete` | Delete records |

Run every command from the `backend/` folder.

## 1. Create the file

```powershell
npx typeorm-ts-node-commonjs migration:create src/database/migrations/AddEmployeePermissions
```

This creates an empty migration named `<timestamp>-AddEmployeePermissions.ts` in this folder.

**Check the number in the file name.** Migrations run from the lowest number to the highest, so yours should be higher than every other file here. If it is not, delete the new file and create it again with `-t` and a higher number:

```powershell
npx typeorm-ts-node-commonjs migration:create src/database/migrations/AddEmployeePermissions -t 1797984000000
```

## 2. Write the change

Replace the contents of the file with the code below. Change `1797984000000` to the number in your own file name, in **both** places.

```ts
import { MigrationInterface, QueryRunner } from 'typeorm';

const GUARD = 'api';
const ROLE = 'super-admin';
const PERMISSIONS = ['employees.view', 'employees.create', 'employees.update', 'employees.delete'];

/** Adds the employee record permissions and grants them to super-admin. Idempotent. */
export class AddEmployeePermissions1797984000000 implements MigrationInterface {
  name = 'AddEmployeePermissions1797984000000';

  public async up(q: QueryRunner): Promise<void> {
    for (const permission of PERMISSIONS) {
      // Add the permission, unless it already exists.
      await q.query(
        `INSERT INTO "PERMISSIONS" ("NAME", "GUARD_NAME")
         SELECT :1, :2 FROM DUAL
         WHERE NOT EXISTS (SELECT 1 FROM "PERMISSIONS" WHERE "NAME" = :3 AND "GUARD_NAME" = :4)`,
        [permission, GUARD, permission, GUARD],
      );
      // Grant it to super-admin, unless it is already granted.
      await q.query(
        `INSERT INTO "ROLE_HAS_PERMISSIONS" ("PERMISSION_ID", "ROLE_ID")
         SELECT p."ID", r."ID" FROM "PERMISSIONS" p, "ROLES" r
         WHERE p."NAME" = :1 AND p."GUARD_NAME" = :2 AND r."NAME" = :3 AND r."GUARD_NAME" = :4
         AND NOT EXISTS (SELECT 1 FROM "ROLE_HAS_PERMISSIONS" x WHERE x."PERMISSION_ID" = p."ID" AND x."ROLE_ID" = r."ID")`,
        [permission, GUARD, ROLE, GUARD],
      );
    }
  }

  public async down(q: QueryRunner): Promise<void> {
    // Deleting a permission also removes it from every role and user that had it.
    for (const permission of PERMISSIONS) {
      await q.query(`DELETE FROM "PERMISSIONS" WHERE "NAME" = :1 AND "GUARD_NAME" = :2`, [permission, GUARD]);
    }
  }
}
```

To reuse this for another page, change the class name, the `name` value and the `PERMISSIONS` list. Name permissions `area.action`; the role dialog groups them by the part before the dot.

`:1`, `:2` and so on are placeholders, filled in order from the list after the SQL. Use them instead of putting values directly into the SQL text.

## 3. Run it

First check which database your `.env` points to. Then list the migrations:

```powershell
npm run migration:show
```

`[X]` means already run and `[ ]` means waiting. The next command runs **every** waiting migration, so make sure yours is the only one, or that you want the others too:

```powershell
npm run migration:run
```

Run `npm run migration:show` again. Yours should now have an `[X]`.

## 4. Check the result

1. Sign in as a super-admin and open **Roles & permissions**.
2. Click **New role**. An **employees** group with the four permissions should appear.
3. Create the roles (the project's own migration already adds these two):
   - `employee-viewer`: tick `employees.view`.
   - `employee-admin`: tick all four.
4. Assign the roles to people on the **Users** page.

Permissions do not include each other, so any role that can create, edit or delete should also have `employees.view`.

## 5. Update the schema document

Add the new permissions to the "Seed data" line in [schema.md](../../../database/schema.md). If a migration changes tables or columns, update the diagram there too.

## 6. Use the permissions in code

A permission does nothing until code checks it. When you build the page:

**Backend:** this is the real protection, so put it on every endpoint.

```ts
@Get()
@RequirePermissions('employees.view')
list() { /* ... */ }

@Delete(':id')
@RequirePermissions('employees.delete')
remove() { /* ... */ }
```

An endpoint without `@RequirePermissions` is open to every signed-in user.

**Frontend:** this only hides what people cannot use.

```tsx
if (!can(session, 'employees.view')) return <NoAccess what="employee records" />;
```

Add the menu link in `frontend/src/app/admin/layout.tsx` with the same `can(...)` check. The audit log is a complete example to copy: `backend/src/audits/audits.controller.ts` and `frontend/src/app/admin/audits/page.tsx`.

## Undoing a migration

```powershell
npm run migration:revert
```

This undoes only the **last migration that ran**, by calling its `down` method. For this example, that also removes the four permissions from every role you gave them to. Running the migration again restores only the super-admin grants.

## Rules to remember

- **Do not edit a migration that has run on a shared database.** It will not run again there. Create a new migration instead.
- **Do not rename a migration after it has run.** It would be treated as a new one.
- **Back up before any migration that deletes data.** `down` can recreate a table, but not the rows that were in it.
- **Do one table change at a time.** Oracle saves `CREATE`, `ALTER` and `DROP` immediately, so they are not undone if a later step fails. Check whether something exists before creating it, as `CreateAccessControl` does, so the migration can safely be run again.

## Common problems

| Problem | Fix |
|---|---|
| `Unknown argument: AddEmployeePermissions` | Pass the full path, as in step 1. `npm run migration:create -- Name` does not work. |
| `migration name is wrong` | The class name and `name` must end with the 13-digit number. |
| The permission is missing from the role dialog | Check that `migration:show` has an `[X]` for it, then reload the page. |
| `Unknown permission` when saving a role | The migration has not run on this database. |
