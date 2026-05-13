# Nginx

## Overview
This component documents the Nginx reverse proxy service used by the project. Nginx is the sole internet-facing entry point — it terminates TLS in production, routes `/api/` to the NestJS backend, and proxies all other requests to the frontend. It is always containerized; there is no standalone run mode.

## Stack
- Base image: `nginx:alpine`
- Compose service: `nginx`
- Dev config: `nginx/nginx.dev.conf` (bind-mounted at runtime)
- Prod config: `nginx.prod.conf` (baked into image at build time)
- Networks: `proxy-net` (external ingress), `app-net` (reaches frontend and backend by service name)

## Features
- Single HTTP entry point in development (port 80).
- HTTP → HTTPS redirect + TLS 1.2/1.3 termination in production.
- WebSocket proxy with long-lived connection support (Vite HMR in dev; WS/API endpoints in prod).
- Gzip compression for common text and asset types.
- Security headers: HSTS, X-Frame-Options, X-Content-Type-Options, X-XSS-Protection, Referrer-Policy, Permissions-Policy, Content-Security-Policy.
- Rate limiting: API endpoints (10 req/s, burst 20); auth endpoints (3 req/min, burst 5).
- Proxy cache for frontend static assets in production.
- Health check endpoint at `/nginx-health`.
- ACME challenge passthrough for Let's Encrypt cert renewal.

## Prerequisites
- Docker Desktop with Compose v2.
- Environment file (`.env.development` or `.env.production`) populated from `.env.example`.
- For production or local prod testing: TLS certificates in `nginx/ssl/` (see [TLS Certificate Setup](#tls-certificate-setup)).

## Configuration
All Nginx configuration is file-based. Environment variables passed to the Nginx service affect `nginx.prod.conf` template substitution.

| Variable | Purpose | Default |
|---|---|---|
| `NGINX_HOST` | `server_name` in the production server blocks | `localhost` |
| `NGINX_PORT` | Informational; host port bindings set in compose overlays | `80` |

### TLS Certificate Setup

Nginx expects cert and key at `/etc/nginx/ssl/cert.pem` and `/etc/nginx/ssl/key.pem` inside the container. The compose prod overlay bind-mounts `nginx/ssl/` into the container read-only.

**Self-signed (development / local prod testing):**

```bash
bash scripts/generate-ssl.sh
# or with a custom domain:
bash scripts/generate-ssl.sh yourdomain.local
```

Output: `nginx/ssl/cert.pem` and `nginx/ssl/key.pem` (4096-bit RSA, valid 825 days).

**Let's Encrypt (production):**

Place Let's Encrypt certificate files in `nginx/ssl/` with the expected names:

```
nginx/ssl/cert.pem    ← fullchain.pem
nginx/ssl/key.pem     ← privkey.pem
```

The HTTP → HTTPS server block includes an ACME challenge passthrough at `/.well-known/acme-challenge/` for cert renewal workflows.

## Run in Docker

Development:

```bash
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

Production:

```bash
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Nginx starts only after both frontend and backend pass their healthchecks (`depends_on: condition: service_healthy`).

### Development Behavior (`nginx.dev.conf`)

Applies when the `docker-compose.dev.yml` overlay bind-mounts `nginx/nginx.dev.conf` over `/etc/nginx/conf.d/default.conf`.

- **Port:** 80 (HTTP only, no TLS).
- **Upstreams:**
  - `vite_frontend` → `frontend:5173`
  - `nestjs_backend` → `backend:3000`
- **Routing:**

| Path | Upstream | Notes |
|---|---|---|
| `/api/` | `nestjs_backend` | Preserves `/api/` prefix; NestJS global prefix is `api` |
| `/` | `vite_frontend` | WebSocket upgrade enabled; `proxy_read_timeout 86400s` for HMR |
| `/nginx-health` | — | Returns `200 ok` |

- `client_max_body_size 50M`.

### Production Behavior (`nginx.prod.conf`)

Baked into the image. Port bindings from compose prod overlay: `80:80` and `443:443`.

**Rate limiting zones:**

| Zone | Rate | Burst | Applied to |
|---|---|---|---|
| `api_limit` | 10 req/s | 20 (nodelay) | `/api/` |
| `auth_limit` | 3 req/min | 5 (nodelay) | `/api/auth/` |

**Upstreams:**
- `frontend_prod` → `frontend:80`
- `backend_prod` → `backend:3000`

**Routing:**

| Path | Upstream | Rate limit | Cache |
|---|---|---|---|
| `/api/auth/` | `backend_prod` | `auth_limit` | No |
| `/api/` | `backend_prod` | `api_limit` | No |
| `/` | `frontend_prod` | — | `static_cache` (200 responses cached 1 day) |
| `/.well-known/acme-challenge/` | `/var/www/certbot` | — | — |
| `/nginx-health` | — | — | — |

The HTTP server block (port 80) redirects all non-ACME traffic to HTTPS.

**TLS:**
- Protocols: TLSv1.2 and TLSv1.3.
- Certificate: `/etc/nginx/ssl/cert.pem`.
- Key: `/etc/nginx/ssl/key.pem`.
- OCSP stapling is configured in the file but commented out (incompatible with self-signed certs; uncomment for Let's Encrypt with `ssl_trusted_certificate`).

**Security headers:**

| Header | Value |
|---|---|
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Frame-Options` | `SAMEORIGIN` |
| `X-Content-Type-Options` | `nosniff` |
| `X-XSS-Protection` | `1; mode=block` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `geolocation=(), microphone=(), camera=()` |
| `Content-Security-Policy` | See `nginx/nginx.prod.conf` for the full directive |

**Gzip:** enabled, compression level 6, applied to text/plain, text/css, text/xml, application/json, application/javascript, application/xml+rss, application/atom+xml, image/svg+xml.

- `client_max_body_size 25M`.

### Dockerfile Behavior
- Base: `nginx:alpine`.
- The production config (`nginx.prod.conf`) is copied into the image at `/etc/nginx/conf.d/default.conf` at build time.
- In development, `docker-compose.dev.yml` bind-mounts `nginx/nginx.dev.conf` over `/etc/nginx/conf.d/default.conf`, so the dev config does not need to be baked into the image.
- Exposes ports 80 and 443.

### Named Volumes
From `docker-compose.yml`:
- `nginx-logs`: Nginx access and error logs (`/var/log/nginx`).
- `nginx-cache`: Nginx proxy cache (`/var/cache/nginx`).

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `NGINX_HOST` | Server name used in production `server_name` directives | `localhost` |
| `NGINX_PORT` | Informational; actual port bindings are set in compose overlay files | `80` |
