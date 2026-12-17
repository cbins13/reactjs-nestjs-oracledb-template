# Next.js + NestJS + Oracle

A Next.js App Router frontend and NestJS 11 API running directly on your host, connected to an existing Oracle database.

## Requirements

- Node.js 22 LTS and npm.
- A reachable Oracle database and an application schema with permission to create tables and sequences.
- Oracle Instant Client only if using the driver's thick mode.

## Configuration

Copy `.env.example` to `.env` in the project root if you do not already have one. Set `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_SERVICE`, `DATABASE_USER`, and `DATABASE_PASSWORD` for your Oracle instance.

The backend reads `backend/.env` first, then the root `.env`. Existing process environment variables take priority. Migration and seeding commands use the same file precedence and must run from `backend/`.

`ORACLE_DRIVER_MODE=thin` requires no client libraries. For thick mode, set `ORACLE_DRIVER_MODE=thick` and export `ORACLE_CLIENT_LIB_DIR` in the shell before starting the backend. It must point to the directory containing the Oracle Client libraries, not to an individual DLL. The backend initializes the driver before Nest loads its configuration, so thick-mode variables must be present in the process environment at startup.

`BACKEND_PORT` defaults to `3000`. `FRONTEND_URL` defaults to `http://localhost:5173` for CORS. The frontend forwards `/api/*` to `http://localhost:3000`, stripping `/api`. To change the API destination, copy `frontend/.env.example` to `frontend/.env.local` and set `BACKEND_URL` before building or starting Next.js. Restart after changes. This server-only setting is separate from the backend root `.env`.

## Database setup

For an empty application schema:

1. Have an administrator create the application user on the intended Oracle service. Review `backend/database/setup/01_grant_privileges.sql`, replace `dev` with your application username, and apply the required grants.
2. Connect directly to that service as the application user and run `backend/database/setup/02_create_tables.sql` once. It creates the baseline tables and development accounts in the connected user's schema.
3. From `backend/`, install dependencies and run `npm run migration:run`. The first migration creates `REFRESH_TOKEN`; later migrations maintain development passwords and role assignments.

Do not run the baseline script against an existing schema. If tables already exist, check migration history with `npm run migration:show` before applying pending migrations. An existing `REFRESH_TOKEN` table with no corresponding migration history needs reconciliation before running its create-table migration.

Schema synchronization and automatic migrations are disabled. Starting the API does not create tables. `GET /health` checks application liveness; it does not verify that all schema tables exist.

The baseline includes development accounts `admin` / `admin123` and `dev.user` / `dev123`. The optional seed runner adds reference data and five generated users; it does not replace initial schema setup.

## Run locally

In one terminal:

```powershell
cd backend
npm install
npm run start:dev
```

In a second terminal, starting from the repository root:

```powershell
cd frontend
npm install
npm run dev
```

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
npm run migration:generate -- DescriptiveName
npm run migration:create -- DescriptiveName
npm run migration:revert
npm run seed:run
```

Review generated migrations before applying them. Seeders run in dependency order: module categories, roles, system modules, then users. Reference seeders skip existing codes; the user seeder adds five users each time.

## Authentication and API

Swagger describes user, role, module-category, and system-module endpoints and supports bearer authentication.

| Endpoint | Access | Purpose |
|---|---|---|
| `POST /auth/login` | Public | Exchange username/password for access and refresh tokens |
| `POST /auth/refresh` | Public | Rotate a refresh token |
| `POST /auth/logout` | Bearer token | Revoke one or all refresh sessions |
| `GET /auth/me` | Bearer token | Read the current user's identity and roles |

Set `JWT_SECRET` and configure token lifetime with `JWT_ACCESS_EXPIRES_IN` and `JWT_REFRESH_EXPIRES_IN`. Passwords use bcrypt; refresh tokens are stored as SHA-256 hashes.

Connection pooling is controlled by `DB_POOL_MAX`, `DB_POOL_MIN`, `DB_POOL_INCREMENT`, `DB_POOL_TIMEOUT`, and optional `DB_QUEUE_MAX`.

## Build

Run `npm run build` separately in `backend/` and `frontend/`. Start the compiled API with `npm run start:prod` from `backend/`. Run `npm run start` from `frontend/` to serve the production frontend on port 5173. API rewrites work with both development and production Next.js servers. Run `npm run typecheck` from `frontend/` to generate route types and check TypeScript.