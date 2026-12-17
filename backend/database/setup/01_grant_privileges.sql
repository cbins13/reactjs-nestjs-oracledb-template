-- Run as an administrator connected directly to the application's Oracle service.
-- Create the application user first if it does not exist.
-- Replace dev with your DATABASE_USER before running these statements.
GRANT CREATE SESSION TO dev;
GRANT CREATE TABLE TO dev;
GRANT CREATE VIEW TO dev;
GRANT CREATE SEQUENCE TO dev;
GRANT CREATE PROCEDURE TO dev;
GRANT CREATE TRIGGER TO dev;
GRANT CREATE TYPE TO dev;
GRANT UNLIMITED TABLESPACE TO dev;