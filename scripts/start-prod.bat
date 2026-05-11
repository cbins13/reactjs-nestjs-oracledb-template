@echo off
:: ============================================================
:: scripts/start-prod.bat
:: Build and start the production stack
::
:: Usage: scripts\start-prod.bat
::
:: What it does:
::   1. Builds production multi-stage images
::   2. Starts all services in detached mode (-d)
::   3. Prints service URLs after startup
::
:: Prerequisites:
::   - nginx/ssl/cert.pem and nginx/ssl/key.pem must exist
::     Run: scripts/generate-ssl.sh (for self-signed dev certs)
::     OR:  Place Let's Encrypt certs (fullchain.pem → cert.pem,
::                                     privkey.pem → key.pem)
::   - .env.production must have all CHANGE_ME values replaced
:: ============================================================

setlocal enabledelayedexpansion

echo.
echo ============================================================
echo  Starting PRODUCTION stack
echo ============================================================
echo.

set COMPOSE_PROJECT_NAME=app
set SCRIPT_DIR=%~dp0
set PROJECT_ROOT=%SCRIPT_DIR%..
cd /d "%PROJECT_ROOT%"

:: Validate prerequisites
docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not running.
    exit /b 1
)

if not exist "nginx\ssl\cert.pem" (
    echo [ERROR] SSL certificate not found at nginx\ssl\cert.pem
    echo         Run: bash scripts/generate-ssl.sh    (self-signed for testing)
    echo         OR:  Copy Let's Encrypt certs to nginx/ssl/
    exit /b 1
)

if not exist "nginx\ssl\key.pem" (
    echo [ERROR] SSL private key not found at nginx\ssl\key.pem
    exit /b 1
)

:: Warn about CHANGE_ME values
findstr /c:"CHANGE_ME" .env.production >nul 2>&1
if not errorlevel 1 (
    echo [WARNING] .env.production still contains CHANGE_ME placeholder values!
    echo           Replace all CHANGE_ME values before deploying to production.
    echo.
    set /p CONTINUE="Continue anyway? (y/N): "
    if /i not "!CONTINUE!"=="y" exit /b 1
)

:: Build and start
docker compose ^
    --env-file .env.production ^
  -f docker-compose.yml ^
  -f docker-compose.prod.yml ^
  up -d --build

echo.
echo [INFO] Production stack started.
echo [INFO] Services:
echo         Frontend + API:  https://localhost
echo         API health:      https://localhost/api/health
echo         NGINX health:    https://localhost/nginx-health
echo.
echo [INFO] View logs:
echo         All services:    docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml logs -f
echo         Backend only:    docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.prod.yml logs -f backend
echo.

endlocal
