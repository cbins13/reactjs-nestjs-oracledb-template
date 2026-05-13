# Oracle Database

## Overview
This component documents the Oracle XE service used by the project, how it is initialized in Docker, how the backend connects in thin or thick driver mode, and how to run migration and SQL access workflows.

## Stack
- Oracle image: `gvenzl/oracle-xe:21-slim`
- Compose service: `oracle-db`
- Default database identifiers: `SID=XE`, `PDB=XEPDB1`
- SQL shell tool: `sqlplus`
- Backend ORM/driver: `typeorm` + `oracledb`

## Features
- Auto-creates application DB user from `APP_USER` and `APP_USER_PASSWORD` in `XEPDB1`.
- Runs init scripts from `docker/oracle/init-scripts` on first container creation.
- Persists Oracle data and diagnostics in named Docker volumes.
- Supports backend Oracle driver modes:
  - `thick`: attempts `oracledb.initOracleClient(...)`
  - `thin`: skips Oracle client initialization
- Supports TypeORM migration commands for inspect/run/revert/single-migration workflows.

## Prerequisites
- Docker Desktop with Compose v2.
- Environment file (`.env.development` or `.env.production`) populated from `.env.example`.
- For thick mode outside containers: Oracle Instant Client installed if required by your platform setup.

## Configuration
Set Oracle and backend connection values in your environment file.

Recommended container-backed development values:

```env
DATABASE_TYPE=oracle
DATABASE_HOST=oracle-db
DATABASE_PORT=1521
DATABASE_CONNECTION_STRING=oracle-db:1521/XEPDB1
DATABASE_USER=appuser
DATABASE_PASSWORD=<match APP_USER_PASSWORD>

NODE_ORACLEDB_DRIVER_MODE=thick
NODE_ORACLEDB_CLIENT_LIB_DIR=

ORACLE_PASSWORD=<sys/system password>
APP_USER=appuser
APP_USER_PASSWORD=<application user password>

SCHEMA_1=APPUSER
SCHEMA_2=APPUSER
SCHEMA_3=APPUSER
```

Driver mode behavior implemented by backend runtime:
- App startup (`backend/src/main.ts`):
  - Uses `NODE_ORACLEDB_DRIVER_MODE` (`thick` default behavior, `thin` to disable thick init).
  - Honors legacy `ORACLE_THICK_MODE=false` as thin fallback.
  - If thick mode init fails, the app logs a warning and continues in thin mode.
- TypeORM CLI datasource (`backend/src/typeorm.datasource.ts`):
  - Applies the same mode gate (`thin` skips init; `thick` attempts init).
  - If init fails, datasource creation continues and connection errors surface during DB operations.

## Run Standalone
Use this when your backend runs against a locally installed Oracle instance (not the Compose `oracle-db` service).

1. Point backend environment variables at local Oracle:

```env
DATABASE_TYPE=oracle
DATABASE_HOST=<local-oracle-host>
DATABASE_PORT=1521
DATABASE_CONNECTION_STRING=<host>:1521/<service-name-or-pdb>
DATABASE_USER=<existing-local-user>
DATABASE_PASSWORD=<password>
NODE_ORACLEDB_DRIVER_MODE=thin
```

2. From `backend/`, run migrations:

```bash
npm run migration:show
npm run migration:run
```

3. Optional migration operations:

```bash
npm run migration:run:one -- <MigrationNameOrPrefix>
npm run migration:revert
```

Migration script mapping (`backend/package.json`):
- `migration:show` -> `src/migration-runner.ts show`
- `migration:run` -> `src/migration-runner.ts run`
- `migration:run:one -- <name-or-prefix>` -> `src/migration-runner.ts run:one <arg>`
- `migration:revert` -> `src/migration-runner.ts revert`

## Run in Docker
Start Oracle (and dependent services) with compose base + environment overlay.

Development:

```bash
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

Production:

```bash
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

### Container Behavior
- Image: `gvenzl/oracle-xe:21-slim`
- Defaults: `SID=XE`, `PDB=XEPDB1`
- User bootstrap:
  - `ORACLE_PASSWORD` sets SYS/SYSTEM password.
  - `APP_USER` and `APP_USER_PASSWORD` create the app user in `XEPDB1` before init scripts run.
- Init scripts:
  - Mounted from `docker/oracle/init-scripts` to `/container-entrypoint-initdb.d`.
  - Executed in alphabetical order after `APP_USER` creation.
  - Run once on first container creation with a fresh `oracle-data` volume.

### Named Volumes
From `docker-compose.yml`:
- `oracle-data`: Oracle datafiles, control files, redo logs.
- `oracle-logs`: Oracle diagnostics (alert log and trace files).

If you remove volumes (`docker compose down -v`), initialization runs again and persisted DB data is lost.

### SQLPlus and Database Access
Confirm service state:

```bash
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml ps
```

Open SQLPlus in the Oracle container:

```bash
docker exec -it app-oracle-db sqlplus appuser/<APP_USER_PASSWORD>@XEPDB1
```

List schema tables:

```sql
SELECT table_name FROM user_tables ORDER BY table_name;
```

Check seeded authorization/admin data:

```sql
SELECT id, code, name, status FROM role ORDER BY id;
SELECT id, username, displayname, userstatus FROM users ORDER BY id;
SELECT user_id, role_id FROM user_role ORDER BY user_id, role_id;
SELECT id, code, name FROM module_category ORDER BY id;
SELECT id, code, name, route, module_category_id FROM module ORDER BY id;
SELECT role_id, module_id, ctrl FROM role_module ORDER BY role_id, module_id;
```

Verify module controls for admin:

```sql
SELECT u.username, r.code AS role_code, m.code AS module_code, rm.ctrl
FROM users u
JOIN user_role ur ON ur.user_id = u.id
JOIN role r ON r.id = ur.role_id
JOIN role_module rm ON rm.role_id = r.id
JOIN module m ON m.id = rm.module_id
WHERE UPPER(u.username) = 'ADMIN'
ORDER BY m.code, rm.ctrl;
```

Run one-shot SQL from host shell:

```bash
docker exec -i app-oracle-db sqlplus -s appuser/<APP_USER_PASSWORD>@XEPDB1 <<'EOF'
SET PAGESIZE 200
SET LINESIZE 200
SELECT id, code, name, status FROM role ORDER BY id;
EXIT
EOF
```

Exit SQLPlus:

```sql
EXIT
```

## Environment Variables
Key Oracle-related variables from `.env.example`:

- `DATABASE_TYPE`: Database driver type (`oracle`).
- `DATABASE_USER`: Oracle user used by backend/TypeORM.
- `DATABASE_PASSWORD`: Oracle password for `DATABASE_USER`.
- `DATABASE_CONNECTION_STRING`: Oracle connect descriptor (`host:port/service`).
- `DATABASE_HOST`: Oracle host.
- `DATABASE_PORT`: Oracle listener port.
- `NODE_ORACLEDB_DRIVER_MODE`: `thick` or `thin`.
- `NODE_ORACLEDB_CLIENT_LIB_DIR`: Optional Oracle client library path for thick mode.
- `SCHEMA_1`, `SCHEMA_2`, `SCHEMA_3`: Schema identifiers used by backend migrations/DDL context.
- `ORACLE_POOL_MIN`, `ORACLE_POOL_MAX`, `ORACLE_POOL_INCREMENT`, `ORACLE_POOL_TIMEOUT`, `ORACLE_QUEUE_TIMEOUT`, `ORACLE_STMT_CACHE_SIZE`: Oracle pool and statement-cache tuning.
- `ORACLE_PASSWORD`: SYS/SYSTEM bootstrap password for Oracle container.
- `APP_USER`: Application user auto-created in `XEPDB1`.
- `APP_USER_PASSWORD`: Password for `APP_USER`.
