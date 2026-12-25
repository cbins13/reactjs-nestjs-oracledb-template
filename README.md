# Next.js + NestJS + Oracle

A Next.js App Router frontend and NestJS 11 API running directly on your host, connected to an existing Oracle database.

## Requirements

- Node.js 22 LTS and npm.
- A reachable Oracle database and an application schema with permission to create tables and sequences.
- Oracle Instant Client only if using the driver's thick mode.

## Configuration

Copy `.env.example` to `.env` in the project root if you do not already have one. Set `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_SERVICE`, `DATABASE_USER`, and `DATABASE_PASSWORD` for your Oracle instance.

The backend reads `backend/.env` first, then the root `.env`. Existing process environment variables take priority. Database setup, migration, and seeding commands use the same file precedence and must run from `backend/`.

`ORACLE_DRIVER_MODE=thin` requires no client libraries. After configuring your Oracle Client, set `ORACLE_DRIVER_MODE=thick` and `ORACLE_CLIENT_LIB_DIR` in `.env`. Use the directory containing the 64-bit Oracle Client libraries, such as an Oracle home’s `bin` folder. Optionally set `ORACLE_CLIENT_CONFIG_DIR` to a directory holding `tnsnames.ora` or `sqlnet.ora`.

### Targeting Oracle 12.2

An Oracle Client 19c can connect to a 12.2 database, so a 19c client is fine for a 12.2 server. To develop on a newer database (such as 19c) while staying compatible with 12.2, set `ORACLE_TARGET_VERSION=12.2`. Every pooled session then runs `ALTER SESSION SET OPTIMIZER_FEATURES_ENABLE = '12.2.0.1'`, and the API refuses to start against an older server. This does not stop you from writing SQL that only exists in 18c/19c, so test on a real 12.2 instance before release. On startup the API logs the driver mode, client version, and server version.

### Transactions

Inject `TransactionService` (global) and run related writes together. It commits when the callback resolves and rolls back when it throws. Use only the `manager` passed to the callback inside it. Oracle supports `READ COMMITTED` (default) and `SERIALIZABLE`.

```ts
await this.tx.run(async (manager) => {
  await manager.remove(oldToken);
  await manager.save(RefreshToken, newToken);
});
```

### Guidance Office database

The Guidance Office can use a different database from the rest of the application. Set `GUIDANCE_DATABASE_HOST`, `GUIDANCE_DATABASE_SERVICE`, `GUIDANCE_DATABASE_USER` and `GUIDANCE_DATABASE_PASSWORD` (and `GUIDANCE_DATABASE_PORT` if it is not `1521`), or leave them all unset to share the application's connection. If only some are set, the API refuses to start.

The API starts even when that database is unavailable. Guidance pages then show a message, and reconnect on a later request. Migrations, seed scripts and audit records always use the application's own database. `ORACLE_TARGET_VERSION` does not apply to this connection. The driver mode does.

`NODE_ENV=production` selects the university schemas. See `.env.example` for the schema settings.

`BACKEND_PORT` defaults to `3000`. `FRONTEND_URL` defaults to `http://localhost:5173` for CORS. The frontend forwards `/api/*` to `http://localhost:3000`, stripping `/api`. To change the API destination, copy `frontend/.env.example` to `frontend/.env.local` and set `BACKEND_URL` before building or starting Next.js. Restart after changes. This server-only setting is separate from the backend root `.env`.

## Database setup

See the [Oracle schema diagram](backend/database/schema.md) for tables, columns, keys, and relationships.

For the HSU rollout, use the [read-only preflight and device rehearsal](backend/database/hsu-rehearsal.md).

For an empty application schema:

1. Have an administrator create the application user on the intended Oracle service. Review `backend/database/setup/01_grant_privileges.sql`, replace `dev` with your application username, and apply the required grants.
2. Set `DATABASE_SEED_PASSWORD` in `.env`. This is the initial application login password shared by the `admin` and `user` accounts. Quote the value if it contains spaces or `#`.
3. From `backend/`, install dependencies and run `npm run db:setup`. The setup command creates `USERS` and inserts the two accounts with separately salted bcrypt hashes. Existing account passwords are preserved on retries.
4. Run `npm run migration:run` from `backend/`.

Do not run the baseline script against an existing schema. For an existing schema, review the migration history with `npm run migration:show`. The `DropLegacyAuthorizationTables` migration permanently removes data from the six legacy tables while preserving `USERS`. Back up the existing schema before applying it.

Schema synchronization and automatic migrations are disabled. Starting the API does not create tables. `GET /health` checks application liveness; it does not verify that all schema tables exist.

The optional seed runner adds five generated users after initial schema setup.

## Run locally

Both servers restart or reload on code changes. From the repository root, run `npm install` once, install the dependencies in `backend/` and `frontend/`, then start both:

```powershell
npm run dev
```

This runs the API (`nest start --watch`, which restarts the whole process when a file in `backend/src` changes) and the Next.js frontend (`next dev`, which hot-reloads the browser) side by side. Changes to `.env` files are not watched, so restart `npm run dev` after editing them.

To run them separately, use one terminal each:

```powershell
cd backend
npm run start:dev
```

```powershell
cd frontend
npm run dev
```

`npm run start:hmr` in `backend/` is the older webpack hot-module-replacement mode. It swaps modules without restarting, and never restarts if a swap fails. These dev servers do not serve the production builds; `npm start` in either folder runs the last build and does not watch files.

Open http://localhost:5173 for the Next.js frontend. With the default ports:

| Service | URL |
|---|---|
| Next.js frontend | http://localhost:5173 |
| API liveness | http://localhost:3000/health |
| Swagger documentation | http://localhost:3000/docs |

The API has no root `/` route, so `http://localhost:3000/` returns 404. The frontend calls `/api/health`, which its development server forwards to the API's `/health` route.

Both apps reload when source files change. Stop each with Ctrl+C.

## Migrations and seeders

Run these commands from `backend/`:

```powershell
npm run migration:show
npm run migration:run
npx typeorm-ts-node-commonjs migration:generate src/database/migrations/DescriptiveName -d src/config/data-source.ts
npx typeorm-ts-node-commonjs migration:create src/database/migrations/DescriptiveName
npm run migration:revert
npm run seed:run
npm run seed:employees
```

For a step-by-step example, see [How to create a migration](backend/src/database/migrations/README.md).

Review generated migrations before applying them. The user seeder adds five users each time.

`seed:employees` sets up the Employee records example for development: the accounts `employee.viewer` (can only view) and `employee.admin` (can also add, edit and delete), plus five made-up records if the table is empty. Both accounts use `DATABASE_SEED_PASSWORD`. Run the migrations first. It is safe to run again, and it refuses to run when `NODE_ENV` is `production`.

## Authentication and API

Swagger describes the user and authentication endpoints and supports bearer authentication.

| Endpoint | Access | Purpose |
|---|---|---|
| `POST /auth/login` | Public | Exchange username and password for an access token |
| `GET /auth/me` | Bearer token | Read the current user's identity |

`JWT_SECRET` is required: the API refuses to start without it. In production it must be at least 32 characters and not the `.env.example` placeholder. Configure the access token lifetime with `JWT_ACCESS_EXPIRES_IN` (default `15m`) and the refresh token lifetime with `JWT_REFRESH_EXPIRES_IN` (default `7d`). Passwords use bcrypt. Sign-in returns a short-lived JWT access token and a one-time opaque refresh token that is rotated on every use. The API reads the user's status, roles and permissions from the database on every request, so deactivating a user or changing their access takes effect immediately; the roles inside the token are informational. Deactivating or archiving a user also revokes their refresh tokens. The `admin` account created by `npm run db:setup` receives the `super-admin` role from the access-control migration.

Sign-in and password change are rate limited per account (default 5 attempts per 60 seconds, configurable with `AUTH_RATE_LIMIT` and `AUTH_RATE_WINDOW_SECONDS`); extra attempts get HTTP 429 with a `Retry-After` header. Sign-in is limited by username rather than by IP address because the Next.js server makes the requests for every browser. The counters are held in the API process's memory, so they reset on restart and are not shared between instances. Use a shared store such as Redis before running more than one instance. Someone who knows a username can keep that account's sign-in throttled, which is the cost of limiting by account.

Both Thin and Thick modes use connection pooling. Configure the pool with `DB_POOL_MAX`, `DB_POOL_MIN`, `DB_POOL_INCREMENT`, `DB_POOL_TIMEOUT`, and optional `DB_QUEUE_MAX`.

## Build

Run `npm run build` separately in `backend/` and `frontend/`. Start the compiled API with `npm run start:prod` from `backend/`. Run `npm run start` from `frontend/` to serve the production frontend on port 5173. API rewrites work with both development and production Next.js servers. Run `npm run typecheck` from `frontend/` to generate route types and check TypeScript.
