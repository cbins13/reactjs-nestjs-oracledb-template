# Docker Runbook

This runbook contains the operational Docker commands for this repository.

## Prerequisites
- Docker Desktop is running.
- Linux containers mode is enabled.
- Environment files are created from `.env.example`.

Required files at project root:
- `.env.development`
- `.env.production`
- `.env.example`

For local production-profile runs, ensure TLS files exist in `nginx/ssl`.
Generate them with:

```bash
bash scripts/generate-ssl.sh
```

## Development Stack Lifecycle

### 1) Validate compose configuration
```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml config --quiet
```

### 2) Build images
```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml build
```

### 3) Start stack
```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

### 4) Check status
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

### 6) Rebuild frontend and backend only
```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d --no-deps --build --force-recreate --renew-anon-volumes frontend backend
```

### 7) Stop stack
```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml down
```

### 8) Stop stack and remove volumes (destructive)
```powershell
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml down -v
```

## Production Stack Lifecycle

### 1) Generate TLS files
```bash
bash scripts/generate-ssl.sh
```

### 2) Validate compose configuration
```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml config --quiet
```

### 3) Build images
```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml build
```

### 4) Start stack
```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

### 5) Check status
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

### 7) Stop stack
```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml down
```

### 8) Stop stack and remove volumes (destructive)
```powershell
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml down -v
```

## Seeder Commands

### Run seeders with npm (from backend directory)
```powershell
cd backend
npm run seed:all
```

Other supported options:
```powershell
npm run seed:tables
npm run seed:class
npm run seed:fresh
```

### Run seeders with Docker one-shot service
```powershell
docker compose --env-file .env.development --profile seed -f docker-compose.yml -f docker-compose.dev.yml up --build seed-db
```

## Environment File Guidance
- Compose interpolation relies on the file passed to `--env-file`.
- Use `.env.development` with development overlay commands.
- Use `.env.production` with production overlay commands.
- Keep variable names and defaults aligned with `.env.example`.

If commands are run without the correct `--env-file`, Docker may warn that variables are unset even when values exist in a different env file.