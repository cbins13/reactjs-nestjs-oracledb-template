# Oracle schema

The [setup SQL](setup/02_create_tables.sql) creates the `USERS` table. The [legacy-table migration](../src/database/migrations/1797465600000-DropLegacyAuthorizationTables.ts) removes the retired tables from existing schemas.

```mermaid
erDiagram
    USERS {
        NUMBER ID PK "Identity"
        NVARCHAR2(255) USERNAME UK
        NVARCHAR2(255) PASSWORD "Bcrypt hash"
        NVARCHAR2(255) DISPLAYNAME
        NVARCHAR2(20) USERSTATUS
        NUMBER ARCHIVED "Default 0"
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
```

`USERS` has no foreign keys. All columns are required. `CREATEDON` and `UPDATEDON` use Oracle `TIMESTAMP WITH LOCAL TIME ZONE` and default to `SYSTIMESTAMP`. TypeORM tracks migration history in `TYPEORM_MIGRATIONS`.
