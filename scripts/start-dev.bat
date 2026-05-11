@echo off
:: ============================================================
:: scripts/start-dev.bat
:: Start the full development stack
::
:: Usage: scripts\start-dev.bat [--build] [service-name]
::
:: What it does:
::   1. Sets COMPOSE_PROJECT_NAME for consistent container naming
::   2. Merges base + dev compose files
::   3. Builds images only if --build is passed or images don't exist
::   4. Starts all services with logs streaming to terminal
::
:: First-run note:
::   Oracle DB takes 5-15 minutes to initialize on first boot.
::   Watch for "DATABASE IS READY TO USE!" in oracle-db logs.
::   Backend will retry the DB connection automatically.
:: ============================================================

setlocal enabledelayedexpansion

echo.
echo ============================================================
echo  Starting DEVELOPMENT stack
echo ============================================================
echo.

:: Set project name for consistent volume/network naming
set COMPOSE_PROJECT_NAME=app

:: Resolve the script directory and set working directory to project root
set SCRIPT_DIR=%~dp0
set PROJECT_ROOT=%SCRIPT_DIR%..
cd /d "%PROJECT_ROOT%"

:: Check Docker is running
docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not running. Start Docker Desktop first.
    exit /b 1
)

:: Check Oracle registry login (advisory)
echo [INFO] Ensure you have logged in to Oracle Container Registry:
echo        docker login container-registry.oracle.com
echo        (Required to pull Oracle DB 19c image on first run)
echo.

:: Start the dev stack
docker compose ^
  --env-file .env.development ^
  -f docker-compose.yml ^
  -f docker-compose.dev.yml ^
  up --build %*

endlocal
