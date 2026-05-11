1. Confirm containers are running
docker compose --env-file .env.development -f docker-compose.yml -f docker-compose.dev.yml ps

You should see app-oracle-db running.

2. Open SQL shell in Oracle container
docker exec -it app-oracle-db sqlplus appuser/DevPassword123!@XEPDB1

If credentials differ, use APP_USER and APP_USER_PASSWORD from .env.development.

3. List tables in current schema
SELECT table_name FROM user_tables ORDER BY table_name;

4. Query seeded authorization/admin data
SELECT id, code, name, status FROM role ORDER BY id;
SELECT id, username, displayname, userstatus FROM users ORDER BY id;
SELECT user_id, role_id FROM user_role ORDER BY user_id, role_id;
SELECT id, code, name FROM module_category ORDER BY id;
SELECT id, code, name, route, module_category_id FROM module ORDER BY id;
SELECT role_id, module_id, ctrl FROM role_module ORDER BY role_id, module_id;

5. Verify admin has module controls
SELECT u.username, r.code AS role_code, m.code AS module_code, rm.ctrl
FROM users u
JOIN user_role ur ON ur.user_id = u.id
JOIN role r ON r.id = ur.role_id
JOIN role_module rm ON rm.role_id = r.id
JOIN module m ON m.id = rm.module_id
WHERE UPPER(u.username) = 'ADMIN'
ORDER BY m.code, rm.ctrl;

6. Exit SQL shell
EXIT

Optional one-shot query execution
docker exec -i app-oracle-db sqlplus -s appuser/DevPassword123!@XEPDB1 <<EOF
SET PAGESIZE 200
SET LINESIZE 200
SELECT id, code, name, status FROM role ORDER BY id;
EXIT
EOF