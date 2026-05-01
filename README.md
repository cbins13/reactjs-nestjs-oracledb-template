# React Â· NestJS Â· Oracle XE â€” Monorepo

A full-stack local development environment running in Docker Compose.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
  - [1. Clone the repository](#1-clone-the-repository)
  - [2. Configure environment variables](#2-configure-environment-variables)
  - [3. Start the environment](#3-start-the-environment)
  - [4. Install dependencies locally (optional)](#4-install-dependencies-locally-optional)
- [Service URLs](#service-urls)
- [Database](#database)
  - [Schema overview](#schema-overview)
  - [Oracle driver mode thin vs thick](#oracle-driver-mode-thin-vs-thick)
  - [Connection pooling](#connection-pooling)
  - [Connecting via SQL\*Plus](#connecting-via-sqlplus)
  - [Connecting via a GUI client](#connecting-via-a-gui-client)
- [API Documentation (Swagger)](#api-documentation-swagger)
- [Authentication (JWT)](#authentication-jwt)
- [Development Workflow](#development-workflow)
  - [Hot-reload](#hot-reload)
  - [Database migrations](#database-migrations)
  - [Database seeders](#database-seeders)
  - [Useful Docker commands](#useful-docker-commands)
  - [Logs](#logs)
- [Environment Variables](#environment-variables)
- [Features](#features)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

---

## Tech Stack

| Layer    | Technology                              | Version  |
|----------|-----------------------------------------|----------|
| Frontend | React                                   | 18.x     |
| Frontend | Vite (dev server + HMR)                 | 5.x      |
| Backend  | NestJS                                  | 11.x     |
| Backend  | TypeORM                                 | 0.3.x    |
| Backend  | oracledb (thin or thick + Instant Client) | 6.x      |
| Database | Oracle XE                               | 21c      |
| Runtime  | Node.js                                 | 20 LTS   |
| Container| Docker Compose                          | v2       |

---

## Project Structure

```
react-nestjs-oracle-docker/
â”œâ”€â”€ docker-compose.yml          # Orchestrates all services
â”œâ”€â”€ .env                        # Environment variables (copy from .env.example)
â”‚
â”œâ”€â”€ frontend/                   # React 18 + Vite application
â”‚   â”œâ”€â”€ Dockerfile              # Multi-stage: deps â†’ dev â†’ build â†’ prod (nginx)
â”‚   â”œâ”€â”€ vite.config.ts          # Dev server config + /api proxy to backend
â”‚   â””â”€â”€ src/                    # Application source (to be scaffolded)
â”‚
â”œâ”€â”€ backend/                    # NestJS 11 REST API
â”‚   â”œâ”€â”€ Dockerfile              # Multi-stage (bookworm-slim + Oracle IC): deps -> dev -> build -> prod
â”‚   â”œâ”€â”€ package.json
â”‚   â”œâ”€â”€ tsconfig.json
â”‚   â”œâ”€â”€ nest-cli.json
â”‚   â”œâ”€â”€ webpack-hmr.config.js   # Webpack HMR config for fast reloads
â”‚   â””â”€â”€ src/
â”‚       â”œâ”€â”€ main.ts             # Bootstrap + Swagger setup
â”‚       â”œâ”€â”€ app.module.ts
â”‚       â”œâ”€â”€ config/
â”‚       â”‚   â”œâ”€â”€ database.config.ts  # NestJS TypeORM connection factory
â”‚       â”‚   â”œâ”€â”€ data-source.ts      # Standalone DataSource for TypeORM CLI
â”‚       â”‚   â”œâ”€â”€ oracle-thick.ts     # Optional thick mode (initOracleClient)
â”‚       â”‚   â””â”€â”€ oracle-pool.ts      # Pool options from env
â”‚       â”œâ”€â”€ database/
â”‚       â”‚   â”œâ”€â”€ migrations/     # Generated TypeORM migration files
â”‚       â”‚   â”œâ”€â”€ seeders/        # Seeder classes (main + one per entity)
â”‚       â”‚   â””â”€â”€ factories/      # typeorm-extension factories with faker
â”‚       â”œâ”€â”€ users/              # USERS table â€” CRUD
â”‚       â”œâ”€â”€ roles/              # ROLE table â€” CRUD + USER_ROLE assignments
â”‚       â”œâ”€â”€ module-categories/  # MODULE_CATEGORY table â€” CRUD
â”‚       â””â”€â”€ sys-modules/        # MODULE table â€” CRUD + ROLE_MODULE permissions
â”‚
â””â”€â”€ docker/
    â””â”€â”€ oracle/
        â””â”€â”€ init/
            â”œâ”€â”€ 01_create_user.sql   # Grants for the dev schema
            â””â”€â”€ 02_create_tables.sql # DDL + seed data (runs once on first boot)
```

---

## Prerequisites

| Tool | Minimum version | Notes |
|------|-----------------|-------|
| Docker Desktop | 4.x | Enable WSL2 backend on Windows |
| Docker Compose | v2 (plugin) | Bundled with Docker Desktop |
| Node.js | 20 LTS | Only required for local IDE tooling / linting |
| npm | 10.x | Comes with Node 20 |

> **Memory**: Oracle XE 21c requires at least **4 GB RAM** allocated to Docker Desktop (8 GB recommended). Set this under Docker Desktop â†’ Settings â†’ Resources.

---

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd react-nestjs-oracle-docker
```

### 2. Configure environment variables

The `.env` file at the project root is already pre-populated with safe development defaults. Review and adjust if needed:

```bash
# The file is committed for convenience in dev â€” do NOT commit real credentials.
# Copy it if you want a clean starting point:
cp .env .env.local
```

Key variables:

| Variable | Default | Purpose |
|---|---|---|
| `ORACLE_PASSWORD` | `DevPass123!` | SYS / SYSTEM password |
| `APP_USER` | `dev` | Oracle schema user (auto-created in XEPDB1) |
| `APP_USER_PASSWORD` | `DevPass123!` | Password for the dev user |
| `BACKEND_PORT` | `3000` | NestJS listen port |
| `VITE_API_URL` | `http://localhost:3000` | Browser-visible API base URL |

### 3. Start the environment

```bash
docker compose up -d
```

Services start in dependency order: **Oracle â†’ Backend â†’ Frontend**.

Oracle XE takes **2â€“3 minutes** on first boot to initialise the database and run the init SQL scripts. Watch its progress:

```bash
docker compose logs -f oracle
```

Once you see `DATABASE IS READY TO USE!` in the Oracle logs, all services will become healthy automatically.

### 4. Install dependencies locally (optional)

Local installation is not required to run the project (Docker handles everything), but is useful for IDE autocompletion and linting.

```bash
# Backend
cd backend && npm install

# Frontend
cd frontend && npm install
```

---

## Service URLs

| Service | URL | Notes |
|---|---|---|
| Frontend (Vite) | http://localhost:5173 | Hot Module Replacement enabled |
| Backend (NestJS) | http://localhost:3000 | REST API |
| Swagger UI | http://localhost:3000/docs | Interactive API documentation |
| Oracle EM Express | http://localhost:5501/em | Optional DB admin UI |

---

## Database

### Schema overview

The database schema is created automatically on first boot by the SQL init scripts in `docker/oracle/init/`. Tables are created in the `dev` schema inside the `XEPDB1` pluggable database.

```
MODULE_CATEGORY
    â””â”€â”€ MODULE  (FK â†’ MODULE_CATEGORY)
            â””â”€â”€ ROLE_MODULE  (junction: ROLE â†” MODULE, with CTRL permissions)

ROLE
    â””â”€â”€ USER_ROLE  (junction: USERS â†” ROLE)

USERS
```

| Table | Description |
|---|---|
| `MODULE_CATEGORY` | Groups navigation modules by category (e.g. Administration, Reports) |
| `MODULE` | Individual system/navigation modules with a route |
| `ROLE` | Application roles (e.g. SUPER_ADMIN, ADMIN, VIEWER) |
| `USERS` | User accounts |
| `USER_ROLE` | Many-to-many: assigns roles to users |
| `ROLE_MODULE` | Many-to-many: grants roles access to modules, with a `CTRL` permission string |

The `CTRL` column in `ROLE_MODULE` uses a combination of letters to express permissions â€” for example `CRUD`, `R`, `CRU`.

### Oracle driver mode (thin vs thick)

[node-oracledb](https://node-oracledb.readthedocs.io/) can run in **thin** mode (pure JavaScript, no Oracle Client libraries) or **thick** mode (loads **Oracle Instant Client** for full client features).

| Mode | When to use |
|---|---|
| `thin` | Local development without installing Instant Client; smallest setup. Set `ORACLE_DRIVER_MODE=thin` (or omit — thin is the default). |
| `thick` | Docker backend image or any host where Instant Client is installed. Set `ORACLE_DRIVER_MODE=thick` and `ORACLE_CLIENT_LIB_DIR` to the unzipped Instant Client directory. |

The backend Docker image is based on **Debian bookworm-slim** (glibc), downloads **Oracle Instant Client 21.13 Basic Lite** at build time, and sets `ORACLE_CLIENT_LIB_DIR=/opt/oracle/instantclient_21_13`. After changing the Dockerfile, rebuild: `docker compose build backend`.

### Connection pooling

TypeORM passes **`poolSize`** to node-oracledb as **`poolMax`** and merges **`extra`** (`poolMin`, `poolIncrement`, `poolTimeout`, optional `queueMax`). Tune with:

| Variable | Role |
|---|---|
| `DB_POOL_MAX` | Maximum connections in the pool (default `10`) |
| `DB_POOL_MIN` | Minimum connections kept open (default `2`; capped to `DB_POOL_MAX`) |
| `DB_POOL_INCREMENT` | Connections added when the pool grows (default `2`) |
| `DB_POOL_TIMEOUT` | Seconds to wait for a free connection (default `60`) |
| `DB_QUEUE_MAX` | Optional; max pending acquire requests |

### Connecting via SQL\*Plus

```bash
# Bash/Git Bash: quote the connect string so ! in the password is not history-expanded
docker exec -it oracle sqlplus 'dev/DevPass123!@//localhost:1521/XEPDB1'
```

### Connecting via a GUI client

Use these connection details in DBeaver, SQL Developer, or any JDBC client:

| Field | Value |
|---|---|
| Host | `localhost` |
| Port | `1521` |
| Service name | `XEPDB1` |
| Username | `dev` |
| Password | `DevPass123!` |

---

## API Documentation (Swagger)

The backend auto-generates interactive API documentation via `@nestjs/swagger`.

**URL:** http://localhost:3000/docs

Features:
- All endpoints grouped by tag (health, **auth**, users, roles, module-categories, sys-modules)
- Request body schemas with validation rules and examples
- Response schemas with HTTP status codes
- Bearer token authorization (click **Authorize** and paste a JWT)
- Search / filter bar
- Authorization persists across page refreshes

---

## Authentication (JWT)

Implements NestJS **Passport JWT** (`@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`) with a global guard and `@Public()` on routes that stay anonymous.

| Endpoint | Auth | Description |
|---|---|---|
| `POST /auth/login` | Public | Username/password; returns **accessToken** (JWT) + opaque **refreshToken** |
| `POST /auth/refresh` | Public | Body `{ "refreshToken" }`; rotates refresh row and returns new tokens |
| `POST /auth/logout` | Bearer access | Optional body `{ "refreshToken" }` revokes one session; omit body to revoke **all** refresh rows for the user |
| `GET /auth/me` | Bearer access | Returns `userId`, `username`, `roles` from the JWT |

- Access token payload: `sub` (user id), `username`, `roles` (role **codes** from `USER_ROLE` / active roles only).
- Refresh tokens are **opaque** (base64url); only **SHA-256** is stored in `REFRESH_TOKEN`.
- Dev users (`admin` / `dev.user`) use **bcrypt** passwords (`admin123` / `dev123`) via init SQL or migration `HashDevUserPasswords`.
- Run migrations after pulling: `docker exec -it backend npm run migration:run` (creates `REFRESH_TOKEN` and may hash legacy plain passwords).

Set **`JWT_SECRET`** to a long random value in production. Tune **`JWT_ACCESS_EXPIRES_IN`** / **`JWT_REFRESH_EXPIRES_IN`** (e.g. `15m`, `7d`).

---

## Development Workflow

### Hot-reload

| Service | Mechanism | Trigger |
|---|---|---|
| Frontend | Vite HMR | Any change under `frontend/src/` |
| Backend | Webpack HMR (`nest build --webpack --watch`) | Any `.ts` change under `backend/src/` |

Both services bind-mount their source directories into the container, so saving a file on the host immediately triggers recompilation inside the container. No restart required.

> **Windows / WSL2 note:** `vite.config.ts` enables `usePolling: true` to ensure file-change events cross the WSL2 filesystem boundary reliably.

---

### Database migrations

TypeORM migrations track every schema change from the baseline onwards. The initial schema is owned by `docker/oracle/init/02_create_tables.sql`; migrations handle everything from that point forward.

Migration files live in `backend/src/database/migrations/` and are tracked in the `TYPEORM_MIGRATIONS` table in Oracle.

```bash
# Check which migrations have run and which are pending
docker exec -it backend npm run migration:show

# Apply all pending migrations
docker exec -it backend npm run migration:run

# Generate a new migration by diffing entities against the live DB schema
# Replace "DescriptiveName" with something meaningful (e.g. AddEmailToUsers)
docker exec -it backend npm run migration:generate -- DescriptiveName

# Create a blank migration file for manual SQL changes
docker exec -it backend npm run migration:create -- DescriptiveName

# Undo the last applied migration
docker exec -it backend npm run migration:revert
```

> **Workflow when changing an entity:** Edit the entity class â†’ `migration:generate` â†’ review the generated file â†’ `migration:run`.

---

### Database seeders

Seeders populate Oracle with baseline reference data and test users via `typeorm-extension` + `@faker-js/faker`.

```bash
# Run all seeders (baseline categories, roles, modules + 5 fake users)
docker exec -it backend npm run seed:run
```

Seeders execute in FK-safe order automatically:

| Order | Seeder | What it inserts |
|---|---|---|
| 1 | `ModuleCategorySeeder` | 3 categories: `ADMIN`, `USER_MGT`, `SYSTEM` |
| 2 | `RoleSeeder` | 3 roles: `ADMIN`, `USER`, `VIEWER` |
| 3 | `SysModuleSeeder` | 5 modules linked to their categories |
| 4 | `UserSeeder` | 5 fake users generated by `@faker-js/faker` |

Category, role, and module seeders are **idempotent** â€” re-running skips rows that already exist by `CODE`. The user seeder always inserts new rows.

---

### Useful Docker commands

```bash
# Start all services in the background
docker compose up -d

# Rebuild images (after changing a Dockerfile or package.json)
docker compose up -d --build

# Stop all services (data is preserved)
docker compose down

# Stop and delete all volumes (full reset including DB data)
docker compose down -v

# Restart a single service
docker compose restart backend

# Open a shell inside a container
docker exec -it backend sh
docker exec -it frontend sh
docker exec -it oracle bash
```

**Backend unhealthy after `package.json` changes:** The backend uses a named volume for `node_modules`, so new dependencies are not picked up until you refresh it:

```bash
docker compose build backend
docker compose run --rm backend npm install
docker compose up -d backend
```

Alternatively, remove only the backend modules volume (then run `npm install` as above):  
`docker volume rm react-nestjs-oracle_backend_node_modules` (compose project name may prefix the volume).

### Logs

```bash
# Stream all service logs
docker compose logs -f

# Stream logs for a specific service
docker compose logs -f backend
docker compose logs -f oracle

# Check healthcheck status
docker compose ps
```

---

## Environment Variables

All variables are defined in `.env` at the project root and injected into every service via `env_file: .env` in `docker-compose.yml`.

```ini
# Oracle XE 21c
ORACLE_PASSWORD=DevPass123!
APP_USER=dev
APP_USER_PASSWORD=DevPass123!
ORACLE_CHARACTERSET=AL32UTF8

# Backend (NestJS)
NODE_ENV=development
BACKEND_PORT=3000
DATABASE_HOST=oracle
DATABASE_PORT=1521
DATABASE_SERVICE=XEPDB1
DATABASE_USER=dev
DATABASE_PASSWORD=DevPass123!

# node-oracledb (see README: Oracle driver mode)
ORACLE_DRIVER_MODE=thick
ORACLE_CLIENT_LIB_DIR=/opt/oracle/instantclient_21_13

DB_POOL_MAX=10
DB_POOL_MIN=2
DB_POOL_INCREMENT=2
DB_POOL_TIMEOUT=60

# JWT (HS256 access token; refresh rows in REFRESH_TOKEN)
JWT_SECRET=change-this-to-a-long-random-string-in-production-min-32-chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Frontend (Vite)
VITE_API_URL=http://localhost:3000
```

> Variables prefixed with `VITE_` are embedded into the browser bundle at build time. Do not put secrets in `VITE_*` variables.

---

## Features

### Infrastructure
- Dockerised three-service stack (Frontend, Backend, Database)
- Service startup ordering with Docker healthchecks (`oracle` â†’ `backend` â†’ `frontend`)
- Hot-reload for both frontend (Vite HMR) and backend (Webpack HMR via `nest build --webpack --watch`)
- Named volumes for Oracle data persistence and `node_modules` isolation
- Cross-platform compatible (Linux, macOS, Windows with WSL2)

### Backend
- NestJS 11 with TypeORM 0.3 and `oracledb` — **thin** (default) or **thick** with Oracle Instant Client (`ORACLE_DRIVER_MODE`, `ORACLE_CLIENT_LIB_DIR`)
- Configurable connection pool via `DB_POOL_*` environment variables
- **JWT authentication**: `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`; global `JwtAuthGuard` + `@Public()`; opaque refresh tokens in `REFRESH_TOKEN` table (rotated on refresh)
- Passwords stored with **bcrypt** (create/update user APIs hash automatically)
- Full CRUD REST API for: Users, Roles, Module Categories, System Modules
- Roleâ€“User assignment endpoints (`POST /roles/:id/users`)
- Roleâ€“Module permission endpoints (`POST /sys-modules/:id/roles`) with `CTRL` string
- Global `ValidationPipe` with `class-validator` and `class-transformer`
- Swagger UI with Bearer JWT authorization support
- TypeORM migrations (`migration:generate`, `migration:run`, `migration:revert`)
- Database seeders with `typeorm-extension` + `@faker-js/faker` (`seed:run`)

### Database
- Oracle XE 21c (via `gvenzl/oracle-xe:21-full`) â€” no Oracle Container Registry login required
- Baseline schema managed by SQL init scripts (`docker/oracle/init/`)
- `REFRESH_TOKEN` table for JWT refresh sessions (also applied via TypeORM migration)
- Future schema changes managed by TypeORM migrations (`TYPEORM_MIGRATIONS` tracking table)
- Seeder suite for all entities with idempotent reference data and faker-generated test users
- Character set: `AL32UTF8`

---

## Roadmap

> This section will be updated as new features are added.

- [x] JWT authentication (login endpoint, token issuance)
- [ ] Role-based access control guards (`@Roles()` decorator)
- [ ] Frontend React application scaffold (pages, routing, API integration)
- [x] Password hashing with bcrypt
- [ ] Pagination and filtering on list endpoints
- [ ] Frontend component library (shadcn/ui)
- [ ] Unit and integration tests
- [ ] Production Docker Compose (`docker-compose.prod.yml`)
- [ ] CI/CD pipeline configuration

---

## Contributing

1. Create a feature branch from `main`
2. Follow the existing folder structure â€” one NestJS module per domain entity
3. Add `@ApiProperty` decorators to all new entity fields and DTOs
4. Update this README under **Features** and **Roadmap** when adding new capabilities
5. Open a pull request with a clear description of the change
