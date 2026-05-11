# Dockerized Stack Runbook

This repository contains Docker Compose workflows for:
- Development (local/dev)
- Production-like local run (prod profile)

## Quick Start

### Development

1. Review and update `.env.development`.

3. Validate the dev compose files:

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml config --quiet
```

4. Build and start the dev stack:

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

5. Check status and logs:

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml ps
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml logs -f
```

### Production-like Local Run

1. Review and update `.env.production`.

2. Generate local TLS certificates:

```bash
bash scripts/generate-ssl.sh
```

3. Validate the prod compose files:

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml config --quiet
```

4. Build and start the prod stack:

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

5. Check status and logs:

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml logs -f
```

## Prerequisites

1. Docker Desktop is running.
2. Linux containers mode is enabled.
3. Oracle image (`gvenzl/oracle-xe`) is pulled from Docker Hub — no registry login needed.

## Environment Files

Use these files at the project root:
- `.env.development`
- `.env.production`
- `.env.example`

At minimum, set valid values for database and JWT/session secrets before running.

Important: Compose variable interpolation uses the file passed with `--env-file`. Running commands without `--env-file .env.development` or `--env-file .env.production` can produce warnings like `ORACLE_PASSWORD variable is not set` even if the values exist in your environment-specific files.

## Development Commands

### 1) Validate Compose files

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml config --quiet
```

### 2) Build dev images

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml build
```

### 3) Start full dev stack

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d
```

Open the dev stack at `http://localhost` or `http://localhost:80`.
Do not use `https://` for the dev endpoint.

### 4) Check running containers

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml ps
```

### 5) View logs

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml logs -f
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml logs -f backend
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml logs -f frontend
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml logs -f oracle-db
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml logs -f nginx
```

### 6) Rebuild and recreate frontend/backend only

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d --no-deps --build --force-recreate --renew-anon-volumes frontend backend
```

### 7) Stop dev stack

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml down
```

### 8) Stop dev stack and remove volumes (destructive)

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml down -v
```

### 9) Run backend seeders (development)

From the backend folder:

```powershell
cd backend
npm run seed -- --all
```

Useful options:

```powershell
npm run seed -- --tables=roles,users,user_role
npm run seed -- --class=UsersSeeder
npm run seed -- --all --fresh
npm run seed -- --all --fake-users=10
```

Run through Docker (one-shot service):

```powershell
docker compose --env-file .env.development --profile seed -f docker-compose.yml -f docker-compose.dev.yml up --build seed-db
```

## Production Commands

### 1) Validate Compose files

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml config --quiet
```

### 2) Generate self-signed certificates (for local prod test)

```bash
bash scripts/generate-ssl.sh
```

### 3) Build prod images

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml build
```

### 4) Start prod stack

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml up -d
```

Open the prod stack at `https://localhost` or `https://localhost:443` after generating certs.
Port `80` in the prod profile only redirects to HTTPS.

### 5) Check running containers

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml ps
```

### 6) View logs

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml logs -f
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml logs -f backend
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml logs -f frontend
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml logs -f oracle-db
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml logs -f nginx
```

### 7) Stop prod stack

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml down
```

### 8) Stop prod stack and remove volumes (destructive)

```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml down -v
```

## Useful One-Liners

### Build only app tier (no Oracle)

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml build frontend backend nginx
```

### Start only app tier (no Oracle)

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d --no-deps frontend backend nginx
```

### Clean dangling images

```powershell
docker image prune -f
```

## Health/Quick Checks

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml ps
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml ps
```

Expected ports (default):
- Frontend dev: 5173
- Backend: 3000
- NGINX: 80 (dev/prod), 443 (prod)

Browser URLs:
- Dev: `http://localhost`
- Prod: `https://localhost`

## Common Issues

### Oracle container fails to start

The stack uses `gvenzl/oracle-xe:21-slim` from Docker Hub (no login required).
XE takes ~60-90 seconds on first boot; the healthcheck allows up to 120 s.

If the container is unhealthy, check logs:

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml logs oracle-db
```

Common causes:
- `ORACLE_PASSWORD` not set in `.env.development` — this is required by the gvenzl image.
- `APP_USER_PASSWORD` not set — required if `APP_USER` is specified.
- Stale `oracle-data` volume from a previous Enterprise image run. Remove it:

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml down -v
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d oracle-db
```

### Frontend shows `vite: not found`

Recreate with renewed anonymous volumes:

```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d --no-deps --build --force-recreate --renew-anon-volumes frontend
```

### Backend fails due to schema env missing

Ensure these are set in env files:
- `SCHEMA_1`
- `SCHEMA_2`
- `SCHEMA_3`

### Backend cannot reach Oracle

Check Oracle container and DB connection values:
- `DATABASE_HOST`
- `DATABASE_PORT`
- `DATABASE_CONNECTION_STRING`
- `DATABASE_USER`
- `DATABASE_PASSWORD`

### `SSL_ERROR_RX_RECORD_TOO_LONG` on `localhost:80`

This means the browser is attempting HTTPS against an HTTP-only listener.

Use the matching scheme for the stack you started:
- Dev stack: `http://localhost`
- Prod stack: `https://localhost`

If your browser has HTTPS-only mode enabled, disable it for `localhost` or clear the site’s HSTS state before retrying.

## Refresh Token Architecture

The auth flow uses DB-backed refresh sessions in `USER_REFRESH_TOKEN` with token rotation:

1. `POST /api/auth/login` issues access token + `refresh_token` httpOnly cookie.
2. `POST /api/auth/refresh` rotates refresh token (old token revoked, `REPLACED_BY_ID` linked).
3. `POST /api/auth/logout` revokes the active session family for that cookie token.

Storage details:
- Only SHA-256 hash of refresh token is persisted (`TOKEN_HASH`).
- Session lineage is tracked by `SESSION_ID` and `REPLACED_BY_ID`.
- Expired/revoked tokens are cleaned in bounded batches during auth traffic.

Hardening knobs in env:
- `AUTH_LOGIN_RATE_LIMIT`, `AUTH_LOGIN_RATE_WINDOW_MS`
- `AUTH_REFRESH_RATE_LIMIT`, `AUTH_REFRESH_RATE_WINDOW_MS`
- `AUTH_TOKEN_CLEANUP_SAMPLE_RATE`
- `AUTH_TOKEN_RETENTION_DAYS`
- `AUTH_TOKEN_CLEANUP_BATCH_SIZE`

## dbFiles SQL Artifacts

Schema export scripts live in `backend/dbFiles`.

Refresh-token table export is available as:
- `backend/dbFiles/USER_REFRESH_TOKEN.sql` (preferred)
- `backend/dbFiles/USER_REFRESH_TOKEN` (legacy filename kept for compatibility)

## Verify USER_REFRESH_TOKEN Data in Docker Oracle

Run this to inspect current refresh-token state:

```powershell
@"
SET PAGESIZE 200
SET LINESIZE 300
COLUMN session_id FORMAT A30
COLUMN token_hash FORMAT A20
SELECT id, user_id, session_id, SUBSTR(token_hash,1,20) AS token_hash, expires_on, revoked_on, replaced_by_id
FROM user_refresh_token
ORDER BY id DESC;
EXIT
"@ | docker exec -i app-oracle-db sqlplus -s appuser/DevPassword123!@XEPDB1
```
