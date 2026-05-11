@echo off
:: ============================================================
:: scripts/stop-all.bat
:: Stop all running containers for this project
::
:: Usage:
::   scripts\stop-all.bat          (stop dev stack, keep volumes)
::   scripts\stop-all.bat --prod   (stop prod stack, keep volumes)
::   scripts\stop-all.bat --clean  (stop dev stack + remove volumes)
::                                  WARNING: destroys all Oracle data!
:: ============================================================

setlocal enabledelayedexpansion

set COMPOSE_PROJECT_NAME=app
set SCRIPT_DIR=%~dp0
set PROJECT_ROOT=%SCRIPT_DIR%..
cd /d "%PROJECT_ROOT%"

set ENV_FILE=--env-file .env.development
set COMPOSE_FLAGS=-f docker-compose.yml -f docker-compose.dev.yml
set DOWN_FLAGS=

if "%1"=="--prod" (
    set ENV_FILE=--env-file .env.production
    set COMPOSE_FLAGS=-f docker-compose.yml -f docker-compose.prod.yml
    echo [INFO] Stopping PRODUCTION stack...
) else (
    echo [INFO] Stopping DEVELOPMENT stack...
)

if "%1"=="--clean" (
    echo.
    echo [WARNING] --clean will remove ALL named volumes including Oracle data!
    echo           This permanently deletes the Oracle database.
    set /p CONFIRM="Type YES to confirm: "
    if not "!CONFIRM!"=="YES" (
        echo Aborted.
        exit /b 1
    )
    set DOWN_FLAGS=-v
)

docker compose %ENV_FILE% %COMPOSE_FLAGS% down %DOWN_FLAGS%

echo.
echo [INFO] Stack stopped.
if defined DOWN_FLAGS (
    echo [INFO] Volumes removed. Oracle DB will reinitialize on next start.
)

endlocal
