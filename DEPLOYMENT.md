# Production deployment (Windows Server 2016)

The app runs directly on the Windows server at `192.168.5.47`, without containers. nginx for Windows is the only thing the LAN can reach. The Next.js frontend and the NestJS API listen on loopback behind it.

```
Browser ──HTTPS 443──► nginx ─┬─ /                       → Next.js   127.0.0.1:5173
         (80 → 301)           ├─ /_next/static/          → Next.js   (immutable assets)
                              ├─ /health-services-unit/media/(hero-image|video)/<id>
                              │                          → NestJS    127.0.0.1:9999 (streamed directly)
                              └─ /api/*                  → NestJS    127.0.0.1:9999 (/api prefix removed)
```

The paths below assume the project in `C:\reactjs-nestjs-oracledb-template`, nginx in `C:\nginx-1.30.8` and NSSM in `C:\nssm`. Adjust them to your layout.

## 1. Prerequisites

- **Node.js 22 LTS**, 64-bit (Next.js 16 needs 20.9 or newer). Before installing, check that the release you pick lists Windows Server 2016 as supported.
- **nginx for Windows**, stable line 1.26 or newer (`http2 on` needs 1.25.1+). Unzip it to `C:\`; the zip contains the versioned folder, so you get `C:\nginx-1.30.8\nginx.exe`. A newer version unpacks into a different folder: use its path throughout, and update the service as shown in [section 5](#5-windows-services).
- **NSSM**, to run Node and nginx as Windows services. It has no installer and does not add itself to `PATH`; see [Install NSSM](#install-nssm).
- **OpenSSL**, only to create a self-signed test certificate. Git for Windows includes it.
- Oracle access and, for thick mode, the Oracle Client, as described in the [README](README.md).

### Install NSSM

Server 2016 needs NSSM build 2.24-101 or newer: with the older 2.24 release, services can fail to start. In an elevated PowerShell:

```powershell
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$zip = "$env:TEMP\nssm.zip"
Invoke-WebRequest https://nssm.cc/ci/nssm-2.24-101-g897c7ad.zip -OutFile $zip -UseBasicParsing
(Get-FileHash $zip -Algorithm SHA1).Hash   # CA2F6782A05AF85FACF9B620E047B01271EDD11D
```

If the hash matches, put the 64-bit program in `C:\nssm`:

```powershell
Expand-Archive $zip "$env:TEMP\nssm" -Force
New-Item -ItemType Directory -Force C:\nssm
Copy-Item "$env:TEMP\nssm\nssm-2.24-101-g897c7ad\win64\nssm.exe" C:\nssm\
C:\nssm\nssm.exe version
```

If the server cannot download it, copy the zip over from another machine and start at `Expand-Archive`. Leave `nssm.exe` in `C:\nssm`: the installed services run through it and stop working if it is moved or deleted.

## 2. Configure

Root `.env` (read by the API):

```ini
NODE_ENV=production
BACKEND_HOST=127.0.0.1
BACKEND_PORT=9999
FRONTEND_URL=https://192.168.5.47
JWT_SECRET=<at least 32 random characters>
# DATABASE_*, ORACLE_*, DB_POOL_* and HSU_VIDEO_DIR as for development
```

The API refuses to start in production if `JWT_SECRET` is shorter than 32 characters or is the example value. It serves no Swagger docs in production.

If `backend\.env` also exists, its values override the root file.

`frontend\.env.production.local` (read by `next build` and `next start`):

```ini
BACKEND_URL=http://127.0.0.1:9999
```

The port must match `BACKEND_PORT`. Without this file the frontend calls `http://localhost:3000` and sign-in fails. The build stores the address too, so after changing it [rebuild the frontend](#changing-the-api-address).

Use `127.0.0.1`, not `localhost`: on Windows `localhost` can resolve to `::1`, where nothing listens.

## 3. Build

From the project root:

```powershell
npm ci
npm --prefix backend ci
npm --prefix frontend ci
npm run build
```

### Database, first deployment only

The migrations extend a `USERS` table that must already exist. On an empty schema, create it first:

1. Have a database administrator create the application user and apply the grants in `backend\database\setup\01_grant_privileges.sql`, with `dev` replaced by your `DATABASE_USER`.
2. Set `DATABASE_SEED_PASSWORD` in the root `.env` to a strong password. It becomes the first sign-in password of both the `admin` and `user` accounts; change both after signing in.
3. From `backend\`:

   ```powershell
   npm run db:setup
   ```

### Migrations, every deployment

From `backend\`, after the setup above on a first deployment:

```powershell
npm run migration:show
npm run migration:run
```

## 4. nginx

1. Copy the contents of the repository's `conf\` folder into `C:\nginx-1.30.8\conf\`, replacing the files there.
2. Put the TLS certificate and key in `C:\nginx-1.30.8\conf\certs\` as `dashboard-local.crt` and `dashboard-local.key`, or point `conf\h5bp\tls\certificate_files.conf` at your own files. Certificates are not kept in git. To create a self-signed pair for testing:

   ```powershell
   $openssl = "C:\Program Files\Git\usr\bin\openssl.exe"   # not on PATH by default
   & $openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=192.168.5.47" `
     -addext "subjectAltName=IP:192.168.5.47" `
     -keyout C:\nginx-1.30.8\conf\certs\dashboard-local.key -out C:\nginx-1.30.8\conf\certs\dashboard-local.crt
   ```

   Browsers, kiosks and viewing boards warn about a self-signed certificate until it is replaced with one from a CA the devices trust.
3. Check the configuration, from `C:\nginx-1.30.8`:

   ```powershell
   .\nginx.exe -t
   ```

   Continue only when it reports `test is successful`; otherwise the nginx service will not start.

Logs are written to `C:\nginx-1.30.8\logs\` (`access-YYYY-MM-DD.log`, `error.log`).

## 5. Windows services

Run the whole block in one elevated PowerShell window, because the later lines use the variables set at the top. It calls NSSM by its full path, so `nssm` does not need to be on `PATH`. Each app's output goes to a log file so start-up errors can be read.

```powershell
$nssm = "C:\nssm\nssm.exe"
$app  = "C:\reactjs-nestjs-oracledb-template"
$nginx = "C:\nginx-1.30.8"
$node = (Get-Command node).Source

New-Item -ItemType Directory -Force "$app\logs"

# API
& $nssm install dashboard-api $node "dist\main.js"
& $nssm set dashboard-api AppDirectory "$app\backend"
& $nssm set dashboard-api AppEnvironmentExtra NODE_ENV=production
& $nssm set dashboard-api AppStdout "$app\logs\api.log"
& $nssm set dashboard-api AppStderr "$app\logs\api.log"

# Frontend
& $nssm install dashboard-web $node "node_modules\next\dist\bin\next start --hostname 127.0.0.1 --port 5173"
& $nssm set dashboard-web AppDirectory "$app\frontend"
& $nssm set dashboard-web AppEnvironmentExtra NODE_ENV=production
& $nssm set dashboard-web AppStdout "$app\logs\web.log"
& $nssm set dashboard-web AppStderr "$app\logs\web.log"

# nginx, started after both apps
& $nssm install dashboard-nginx "$nginx\nginx.exe"
& $nssm set dashboard-nginx AppDirectory $nginx
& $nssm set dashboard-nginx DependOnService dashboard-api dashboard-web

Start-Service dashboard-api, dashboard-web, dashboard-nginx
Get-Service dashboard-*
```

All three services should show `Running`. If one was installed with a wrong path, correct it with the matching `& $nssm set` line and restart the service.

If nginx moves to another folder, for example after an upgrade, point the service at it:

```powershell
C:\nssm\nssm.exe set dashboard-nginx Application C:\nginx-1.30.8\nginx.exe
C:\nssm\nssm.exe set dashboard-nginx AppDirectory C:\nginx-1.30.8
Restart-Service dashboard-nginx
```

`Running` only means the process has started. Check that the API answers; it can take a few seconds to connect to Oracle:

```powershell
Invoke-WebRequest http://127.0.0.1:9999/health -UseBasicParsing | Select-Object StatusCode, Content
```

The status should be 200. If it cannot connect, read `logs\api.log` in the project folder.

To apply nginx configuration changes, run `.\nginx.exe -t` from `C:\nginx-1.30.8` and then `Restart-Service dashboard-nginx`, which briefly drops open connections. `.\nginx.exe -s reload` usually fails with `Access is denied` here, because the service runs nginx under the LocalSystem account.

## 6. Firewall

Allow only HTTP and HTTPS from the LAN. Both Node apps already listen on loopback; the block rule is a second guard in case one is started without it.

```powershell
New-NetFirewallRule -DisplayName "Dashboard HTTP/HTTPS" -Direction Inbound -Protocol TCP -LocalPort 80,443 -Action Allow
New-NetFirewallRule -DisplayName "Dashboard app ports (block)" -Direction Inbound -Protocol TCP -LocalPort 5173,9999 -Action Block
```

## 7. Check the deployment

From another machine on the LAN:

| Check | Expected |
|---|---|
| `http://192.168.5.47/` | 301 redirect to `https://192.168.5.47/` |
| `https://192.168.5.47/` | The app loads and sign-in works |
| `https://192.168.5.47/api/health` | 200 |
| `https://192.168.5.47/api/docs` | 404 |
| `http://192.168.5.47:9999/health` and `:5173` | Connection refused or timed out |
| Response headers on any page | `X-Frame-Options: DENY`, `Strict-Transport-Security`, no `X-Powered-By` |

### Turning on the Content Security Policy

The CSP starts in report-only mode: browsers log violations in the developer console and block nothing. Open the admin pages, the HSU workspace, the ticket kiosk and the viewing board (with video playing) with the console open. When none of them shows `Content-Security-Policy` violations, rename the `Content-Security-Policy-Report-Only` header in `conf\dashboard-security-headers.conf` to `Content-Security-Policy`, then test and restart nginx as in [section 5](#5-windows-services).

## Updating

In an elevated PowerShell:

```powershell
Set-Location C:\reactjs-nestjs-oracledb-template
Stop-Service dashboard-nginx, dashboard-web, dashboard-api
git pull
npm ci; npm --prefix backend ci; npm --prefix frontend ci
npm run build
npm --prefix backend run migration:run
Start-Service dashboard-api, dashboard-web, dashboard-nginx
```

If `conf\` changed, copy it to `C:\nginx-1.30.8\conf\` again (keeping `certs\`) and run `.\nginx.exe -t` before starting nginx.

### Changing the API address

After changing `BACKEND_PORT` or `BACKEND_URL`, rebuild the frontend and restart, in an elevated PowerShell:

```powershell
Set-Location C:\reactjs-nestjs-oracledb-template
Stop-Service dashboard-nginx, dashboard-web, dashboard-api
npm --prefix frontend run build
Start-Service dashboard-api, dashboard-web, dashboard-nginx
```

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| 502 or 504 page from nginx | `dashboard-web` or `dashboard-api` is stopped or failed to start; read its log in `C:\reactjs-nestjs-oracledb-template\logs\` |
| `nssm` is not recognized | NSSM is not on `PATH`; call it as `C:\nssm\nssm.exe` ([Install NSSM](#install-nssm)) |
| `migration:run` fails on `USERS` with `ORA-00942` | `USERS` does not exist: either `npm run db:setup` was not run first, or `.env` points at the wrong database or user. Correct that, then run the migrations again |
| `dashboard-nginx` fails to start | `C:\nginx-1.30.8\nginx.exe` does not exist, so the service points at the wrong folder ([section 5](#5-windows-services)), `.\nginx.exe -t` reports an error such as a missing certificate, or another program such as IIS is using port 80 or 443 |
| Sign-in shows "We could not reach the sign-in service" | Next.js got no answer from the API; this is not a wrong password. Check that `BACKEND_URL` and `BACKEND_PORT` use the same port ([section 2](#2-configure)), then [rebuild the frontend](#changing-the-api-address). If they match, check the API's `/health` as in [section 5](#5-windows-services) |
| HTTP 429 | A rate limit in `conf\nginx.conf` (pages 20/s, API 10/s, sign-in posts 10/min per IP) or the API's per-account sign-in limit |
| Forms fail with "Invalid Server Actions request" | The request reached Next.js without the original `Host` header; every proxied location must include `proxy-common.conf` |
| Audit log shows `127.0.0.1` as the client | Requests bypassed nginx, which sets `X-Real-IP`, or the API was started without the current `main.ts` |
| Connection closed with no response | The request used a host other than `192.168.5.47` (for example the server's name); the site answers only on its IP |
