-- ============================================================
-- 01_create_user.sql
-- Runs inside XEPDB1 (the default PDB for gvenzl/oracle-xe).
--
-- gvenzl/oracle-xe already creates APP_USER with the password
-- set via APP_USER_PASSWORD, so we only need to grant the
-- additional privileges needed for a dev workload.
-- ============================================================

ALTER SESSION SET CONTAINER = XEPDB1;

-- Extra grants for the dev user (APP_USER is already created)
GRANT CREATE SESSION     TO dev;
GRANT CREATE TABLE       TO dev;
GRANT CREATE VIEW        TO dev;
GRANT CREATE SEQUENCE    TO dev;
GRANT CREATE PROCEDURE   TO dev;
GRANT CREATE TRIGGER     TO dev;
GRANT CREATE TYPE        TO dev;
GRANT UNLIMITED TABLESPACE TO dev;

COMMIT;
