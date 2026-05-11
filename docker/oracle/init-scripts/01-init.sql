-- ============================================================
-- docker/oracle/init-scripts/01-init.sql
-- Oracle XE 21c (gvenzl/oracle-xe) initialization script
--
-- Execution context:
--   The gvenzl/oracle-xe image automatically creates the user
--   specified by APP_USER / APP_USER_PASSWORD env vars in XEPDB1
--   before running scripts in /container-entrypoint-initdb.d/.
--
--   This script runs as the APP_USER (connected to XEPDB1) when
--   the file extension is .sql. To run as SYSDBA, name the file
--   .sysdba.sql (see gvenzl docs for details).
--
-- Re-running:
--   Init scripts run ONCE on first container creation.
--   To re-run: docker compose down -v (removes oracle-data volume)
--   then docker compose up — all data will be lost.
-- ============================================================

-- ── Additional privileges for the auto-created APP_USER ───────
-- gvenzl grants CONNECT and RESOURCE by default.
-- Add any extra grants your application needs here.

GRANT UNLIMITED TABLESPACE TO appuser;

-- Object creation privileges (TypeORM synchronize mode needs these)
GRANT CREATE TABLE     TO appuser;
GRANT CREATE SEQUENCE  TO appuser;
GRANT CREATE PROCEDURE TO appuser;
GRANT CREATE TRIGGER   TO appuser;
GRANT CREATE VIEW      TO appuser;
GRANT CREATE TYPE      TO appuser;
GRANT CREATE INDEX     TO appuser;

-- ── Application schema setup ──────────────────────────────────
-- Add your application-specific DDL below.
-- When TypeORM synchronize: true, tables are auto-created.
-- For production, use TypeORM migrations instead.

-- Example:
-- CREATE TABLE appuser.users (
--   id          NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
--   email       VARCHAR2(255) NOT NULL UNIQUE,
--   created_at  TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL
-- );

COMMIT;
