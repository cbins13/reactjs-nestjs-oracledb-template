# Oracle schema

Baseline: the [setup SQL](setup/02_create_tables.sql) creates `USERS`. Everything after it is a TypeORM migration, built in steps from the [drawSQL template](../schema_template/drawSQL-mysql-export-2026-12-20.sql) (access control, organizations, system, auth extras; the music tables are out of scope). The [legacy-table migration](../src/database/migrations/1797465600000-DropLegacyAuthorizationTables.ts) removes the retired tables from existing schemas.

Naming follows this project, not the template: upper-case names, `CREATEDON`/`UPDATEDON` instead of `created_at`/`updated_at`, and `NVARCHAR2` for text.

## Applied

Step 1: [CreateOrganizations](../src/database/migrations/1797552000000-CreateOrganizations.ts)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : "has"
    ORGANIZATIONS {
        CHAR26 ID PK "ULID"
        NVARCHAR2(255) NAME
        NVARCHAR2(255) SLUG UK
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
    USERS {
        NUMBER ID PK "Identity"
        CHAR26 ORGANIZATION_ID FK "NOT NULL, indexed"
        VARCHAR2(36) PUBLIC_ID UK "UUID, nullable"
        NVARCHAR2(255) USERNAME UK "Login"
        NVARCHAR2(255) EMAIL UK "Nullable, not used for login yet"
        NVARCHAR2(255) PASSWORD "Bcrypt hash"
        NVARCHAR2(255) DISPLAYNAME
        NVARCHAR2(20) USERSTATUS
        NUMBER ARCHIVED "Default 0"
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
```

- `ORGANIZATIONS` holds a seeded default row (`ID` = `00000000000000000000000001`, slug `default`). Existing users are assigned to it.
- `USERS.EMAIL` is nullable, unlike the template, so existing accounts are not given invented addresses. Oracle unique constraints allow multiple NULLs.
- `CREATEDON` and `UPDATEDON` use `TIMESTAMP WITH LOCAL TIME ZONE` and default to `SYSTIMESTAMP`. TypeORM tracks migration history in `TYPEORM_MIGRATIONS`.

Step 2: [CreateAccessControl](../src/database/migrations/1797638400000-CreateAccessControl.ts)

```mermaid
erDiagram
    ROLES ||--o{ ROLE_HAS_PERMISSIONS : "grants"
    PERMISSIONS ||--o{ ROLE_HAS_PERMISSIONS : "granted by"
    ROLES ||--o{ MODEL_HAS_ROLES : "assigned via"
    PERMISSIONS ||--o{ MODEL_HAS_PERMISSIONS : "assigned via"
    USERS }o..o{ MODEL_HAS_ROLES : "MODEL_TYPE=User, no FK"
    USERS }o..o{ MODEL_HAS_PERMISSIONS : "MODEL_TYPE=User, no FK"
    PERMISSIONS {
        NUMBER ID PK "Identity"
        NVARCHAR2(255) NAME "UK with GUARD_NAME"
        NVARCHAR2(255) GUARD_NAME
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
    ROLES {
        NUMBER ID PK "Identity"
        NVARCHAR2(255) NAME "UK with GUARD_NAME"
        NVARCHAR2(255) GUARD_NAME
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
    MODEL_HAS_PERMISSIONS {
        NUMBER PERMISSION_ID PK, FK
        NVARCHAR2(255) MODEL_TYPE PK
        NUMBER MODEL_ID PK
    }
    MODEL_HAS_ROLES {
        NUMBER ROLE_ID PK, FK
        NVARCHAR2(255) MODEL_TYPE PK
        NUMBER MODEL_ID PK
    }
    ROLE_HAS_PERMISSIONS {
        NUMBER PERMISSION_ID PK, FK
        NUMBER ROLE_ID PK, FK
    }
```

- Pivots are polymorphic as in the template: `MODEL_TYPE` + `MODEL_ID` point at any model, so there is no foreign key to `USERS`. Users use `MODEL_TYPE` = `User`. Orphaned rows are not prevented by the database when a user is deleted.
- Deviations from the template, following Spatie's own migration: each pivot has a composite primary key, and the foreign keys to `ROLES` and `PERMISSIONS` use `ON DELETE CASCADE`. Indexes on `(MODEL_ID, MODEL_TYPE)` match the template.
- Seed data (guard `api`): permissions `users.manage`, `roles.manage`, `organizations.manage`, `settings.manage`, and `audits.view` (added by the [AddAuditsViewPermission](../src/database/migrations/1797897600000-AddAuditsViewPermission.ts) migration, super-admin only). Roles `super-admin` (all permissions), `admin` (`users.manage`) and `user` (none). The seeded `admin` user has `super-admin` and `user` has `user`.

Step 3: [CreateAuthExtras](../src/database/migrations/1797724800000-CreateAuthExtras.ts)

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKEN : "has sessions"
    USERS |o--o{ USERS : "invited by"
    USERS {
        NUMBER ID PK
        NUMBER INVITED_BY_ID FK "Self reference, ON DELETE SET NULL"
        NVARCHAR2(255) AVATAR "Nullable"
        CLOB PREFERENCES "Nullable, JSON text"
        VARCHAR2(100) REMEMBER_TOKEN "Nullable, secret"
        VARCHAR2(36) INVITATION_TOKEN "Nullable, secret, indexed"
        TIMESTAMP INVITED_AT "Nullable"
        TIMESTAMP INVITATION_ACCEPTED_AT "Nullable"
        NVARCHAR2(255) SSO_PROVIDER "Nullable, UK with SSO_ID"
        NVARCHAR2(255) SSO_ID "Nullable, indexed"
        CLOB TWO_FACTOR_SECRET "Nullable, secret"
        CLOB TWO_FACTOR_RECOVERY_CODES "Nullable, secret"
        TIMESTAMP TWO_FACTOR_CONFIRMED_AT "Nullable"
    }
    REFRESH_TOKEN {
        NUMBER ID PK "Identity"
        NUMBER USER_ID FK "ON DELETE CASCADE, indexed"
        VARCHAR2(64) TOKEN_HASH UK "SHA-256 hex of the opaque token"
        TIMESTAMP EXPIRES_AT
        TIMESTAMP CREATEDON
    }
```

The diagram shows only the columns this step adds to `USERS`; the others are in the step 1 diagram.

- All new `USERS` columns are nullable. `(SSO_PROVIDER, SSO_ID)` is unique.
- The secret columns (`REMEMBER_TOKEN`, `INVITATION_TOKEN`, `TWO_FACTOR_SECRET`, `TWO_FACTOR_RECOVERY_CODES`) are not selected by default and are excluded from API responses. Encrypt the two-factor values in the app before storing them.
- Left out of the template: `SUBSONIC_API_KEY` and `SUBSONIC_API_KEY_HASH`, which belong to the music app.
- Deviation: `INVITED_BY_ID` uses `ON DELETE SET NULL`, so deleting an inviter does not fail on the users they invited. The template has a plain foreign key.
- `REFRESH_TOKEN` is not in the template. It backs the JWT refresh flow. Only the hash of each token is stored, and a refresh rotates the token.
- This step is schema only. Invitation, SSO and two-factor flows are not implemented yet; refresh and logout are.

Step 4: [CreateSystemTables](../src/database/migrations/1797811200000-CreateSystemTables.ts)

```mermaid
erDiagram
    SETTINGS {
        NVARCHAR2(255) KEY PK
        CLOB VALUE "Nullable"
    }
    AUDITS {
        NUMBER ID PK "Identity"
        NVARCHAR2(255) USER_TYPE "Nullable, e.g. User"
        NUMBER USER_ID "Nullable, no FK"
        NVARCHAR2(255) EVENT
        NVARCHAR2(255) AUDITABLE_TYPE "Indexed with AUDITABLE_ID"
        NVARCHAR2(255) AUDITABLE_ID
        CLOB OLD_VALUES "Nullable, JSON text"
        CLOB NEW_VALUES "Nullable, JSON text"
        CLOB URL "Nullable"
        VARCHAR2(45) IP_ADDRESS "Nullable"
        NVARCHAR2(1023) USER_AGENT "Nullable"
        NVARCHAR2(255) TAGS "Nullable"
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
```

Neither table has foreign keys.

- `AUDITS` is polymorphic like the access-control pivots: `USER_TYPE` + `USER_ID` say who acted and `AUDITABLE_TYPE` + `AUDITABLE_ID` say what changed, so audit rows survive deleting either record. It is indexed on `(USER_ID, USER_TYPE)` as in the template, and on `(AUDITABLE_TYPE, AUDITABLE_ID)` for one record's history, which the template lacks.
- Deviation: `SETTINGS.VALUE` is nullable because Oracle stores an empty string as NULL, so a blank setting reads back as null.
- Deviation: `AUDITS` uses `CREATEDON` and `UPDATEDON` like the other tables.
- `SettingsService` and `AuditsService` exist. The app records these `AUDITS` rows for `AUDITABLE_TYPE` = `User`:
  - `created`, `updated` and `deleted` for user changes. The values hold only `USERNAME`, `EMAIL`, `DISPLAYNAME`, `USERSTATUS`, `ARCHIVED` and `ORGANIZATION_ID`, and `updated` stores just the fields that changed. A password change is recorded as `passwordChanged: true`, never the hash.
  - `login`, `login_failed` (reason `bad_password`, `archived` or `inactive`) and `logout`, tagged `auth`. Failed logins for unknown usernames are not recorded.
  - `USER_ID` is the signed-in user who made the change, or the user themselves for `login` events.

Step 5: [CreateEmployees](../src/database/migrations/1798070400000-CreateEmployees.ts)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ EMPLOYEES : "employs"
    EMPLOYEES {
        NUMBER ID PK "Identity"
        CHAR26 ORGANIZATION_ID FK "NOT NULL, UK with EMPLOYEE_NO"
        NVARCHAR2(50) EMPLOYEE_NO "UK with ORGANIZATION_ID"
        NVARCHAR2(255) NAME
        NVARCHAR2(255) DEPARTMENT "Nullable"
        NVARCHAR2(20) STATUS "ACTIVE or INACTIVE"
        DATE HIRED_ON
        TIMESTAMP CREATEDON
        TIMESTAMP UPDATEDON
    }
```

- `ORGANIZATION_ID` decides who sees a record: the API only returns employees of the signed-in user's organization.
- `(ORGANIZATION_ID, EMPLOYEE_NO)` is unique, so organizations can reuse each other's numbers. The same index covers the foreign key.
- Employee changes are recorded in `AUDITS` with `AUDITABLE_TYPE` = `Employee`.
- The [AddEmployeePermissions](../src/database/migrations/1797984000000-AddEmployeePermissions.ts) migration seeds permissions `employees.view`, `employees.create`, `employees.update` and `employees.delete`, all granted to `super-admin`, and the roles `employee-viewer` (`employees.view`) and `employee-admin` (all four).

The four steps planned from the template are applied; step 5 is not part of the template. The music tables in the template are not part of this schema.

## Health Services Unit

[CreateHsuQueueConfiguration](../src/database/migrations/1798156800000-CreateHsuQueueConfiguration.ts) defines the initial configuration for the shared ticket counter, consultation limits, and display. [CreateHsuQueueTickets](../src/database/migrations/1798243200000-CreateHsuQueueTickets.ts) creates the operational ticket table.

[CreateHsuStaffDirectory](../src/database/migrations/1798416000000-CreateHsuStaffDirectory.ts) creates the initially empty doctor and nurse directory and seeds the HSU admin view, edit, and directory view permissions. Deleting staff writes one `AUDITS` row per entry, with type `HsuStaff` and tag `hsu`.

```mermaid
erDiagram
    CLINIC_QUEUE_TICKETS {
        NUMBER ID PK "Identity"
        VARCHAR2(20) TICKET "BYTE, NOT NULL, display code"
        TIMESTAMP(6) DATETIME "NOT NULL, supplied by issuance"
        VARCHAR2(20) USER_TYPE "BYTE, NOT NULL"
        VARCHAR2(30) QUEUE_TYPE "BYTE, NOT NULL"
        VARCHAR2(10) STATUS "BYTE, nullable, default WAITING"
        VARCHAR2(100) DOCTOR_NAME "BYTE, nullable assignment snapshot"
        VARCHAR2(20) DOCTOR_TYPE "BYTE, nullable assignment snapshot"
        VARCHAR2(20) PRIORITY "BYTE, nullable for normal tickets"
        TIMESTAMP(6) VOIDED_AT "Nullable"
        VARCHAR2(100) VOIDED_BY "BYTE, nullable actor snapshot"
    }
    CLINIC_QUEUE_TICKET_CURRENT {
        NUMBER ID PK "Identity starting at 2"
        NUMBER CURRENT_COUNT "NOT NULL, default 0"
        VARCHAR2(10) QUEUE_STATUS "BYTE, NOT NULL, default ACTIVE, ACTIVE or INACTIVE"
        DATE LAST_RESET_DATE "Nullable, default SYSDATE"
        DATE CREATED_DATE "Nullable, default SYSDATE"
        DATE UPDATED_DATE "Nullable, default SYSDATE"
    }
    CLINIC_QUEUE_CONSULT_LIMIT {
        NUMBER ID PK "Identity starting at 2"
        NUMBER AM_LIMIT "NOT NULL, default 20, 0 to 999"
        NUMBER PM_LIMIT "NOT NULL, default 20, 0 to 999"
        TIMESTAMP(6) UPDATED_AT "NOT NULL, default SYSTIMESTAMP"
    }
    CLINIC_QUEUE_DISPLAY {
        NUMBER ID PK "Identity starting at 2"
        VARCHAR2(10) SELECTED "NOT NULL, default IMAGE, IMAGE or VIDEO"
        NUMBER(1) IS_VIDEO_MUTED "NOT NULL, default 0, 0 or 1"
        NUMBER(1) IS_QUEUE_SOUND_ENABLED "NOT NULL, default 0, 0 or 1"
        TIMESTAMP(6) UPDATED_AT "NOT NULL, default CURRENT_TIMESTAMP"
    }
    CLINIC_DOCTORS_LIST {
        NUMBER ID PK "Identity"
        VARCHAR2(100) LAST_NAME "BYTE, NOT NULL"
        VARCHAR2(100) FIRST_NAME "BYTE, NOT NULL"
        VARCHAR2(10) MIDDLE_INITIAL "BYTE, nullable"
        VARCHAR2(50) SPECIALIZATION "BYTE, NOT NULL"
    }
```

- These tables have no foreign keys. The three configuration tables are used as singletons by convention. Tickets retain assignment and void actor snapshots.
- Assignment accepts PHYSICIAN, DENTIST, HSU HEAD, and NURSE and stores a name and specialization snapshot on the ticket.
- The configuration migration seeds ID 1 in each configuration table. The counter starts at 1 and is active. Both consultation limits start at 20. The display starts in image mode with video audio unmuted. A retry preserves the existing row at ID 1.
- Resets use LAST_RESET_DATE as the receipt version. When the Oracle clock has not advanced beyond the stored version, the reset moves it forward by one second so rapid resets invalidate earlier receipts.
- The counter's before-update trigger sets `UPDATED_DATE` to `SYSDATE`. The consultation limits trigger sets `UPDATED_AT` to `SYSTIMESTAMP` before updates.
- The ticket migration leaves the ticket table empty. `CHK_STATUS` allows `WAITING`, `SERVING`, `COMPLETED`, and `VOIDED`. `CHK_CQ_TICKETS_PRIORITY` allows `URGENT` and `EMERGENCY`. Both columns also accept null.
- Ticket identity is the numeric `ID`. `TICKET` is a display code, and the table has no uniqueness constraint on it. Issuance will supply `DATETIME` from the database clock.

### HSU viewing media

[CreateHsuViewingMedia](../src/database/migrations/1798502400000-CreateHsuViewingMedia.ts) creates these initially empty tables. All columns are required. Primary keys are identity NUMBERs. String lengths use byte semantics and timestamps are TIMESTAMP(6).

```mermaid
erDiagram
    CLINICQUEUE_HERO_IMAGES ||--o{ CQ_HERO_PL_ITEMS : "image"
    CQ_HERO_PLS ||--o{ CQ_HERO_PL_ITEMS : "playlist"
    CLINIC_QUEUE_VIDEOS ||--o{ CQ_VIDEO_PLS_ITEMS : "video"
    CLINIC_QUEUE_VIDEO_PLS ||--o{ CQ_VIDEO_PLS_ITEMS : "playlist"
    CLINICQUEUE_HERO_IMAGES {
        NUMBER IMAGE_ID PK
        VARCHAR2(255) IMAGE_NAME
        VARCHAR2(100) MIME_TYPE
        BLOB IMAGE_BLOB
        TIMESTAMP UPLOAD_TIME
    }
    CQ_HERO_PLS {
        NUMBER PLAYLIST_ID PK
        VARCHAR2(255) PLAYLIST_NAME
        NUMBER(1) IS_ACTIVE
        TIMESTAMP CREATED_AT
        TIMESTAMP UPDATED_AT
    }
    CQ_HERO_PL_ITEMS {
        NUMBER ITEM_ID PK
        NUMBER PLAYLIST_ID FK
        NUMBER IMAGE_ID FK
        NUMBER DISPLAY_ORDER
        NUMBER(1) IS_ACTIVE
        TIMESTAMP UPDATED_AT
    }
    CLINICQUEUE_MARQUEE_ITEMS {
        NUMBER ITEM_ID PK
        VARCHAR2(500) TEXT
        NUMBER DISPLAY_ORDER
        NUMBER(1) IS_ACTIVE
        TIMESTAMP UPDATED_AT
    }
    CLINIC_QUEUE_VIDEOS {
        NUMBER VIDEO_ID PK
        VARCHAR2(255) VIDEO_NAME UK
        VARCHAR2(255) FILE_NAME UK
        VARCHAR2(500) VIDEO_URL UK
        VARCHAR2(150) MIME_TYPE
        NUMBER(19) FILE_SIZE
        NUMBER(1) IS_ACTIVE
        TIMESTAMP CREATED_AT
        TIMESTAMP UPDATED_AT
    }
    CLINIC_QUEUE_VIDEO_PLS {
        NUMBER PLAYLIST_ID PK
        VARCHAR2(255) PLAYLIST_NAME UK
        NUMBER(1) IS_ACTIVE
        TIMESTAMP CREATED_AT
        TIMESTAMP UPDATED_AT
    }
    CQ_VIDEO_PLS_ITEMS {
        NUMBER ITEM_ID PK
        NUMBER PLAYLIST_ID FK
        NUMBER VIDEO_ID FK
        NUMBER DISPLAY_ORDER
        NUMBER(1) IS_ACTIVE
        TIMESTAMP UPDATED_AT
    }
```

- Image and announcement timestamps default to SYSTIMESTAMP. Video timestamps default to CURRENT_TIMESTAMP, and video triggers refresh UPDATED_AT on updates.
- Playlist activity defaults to 0. Video, membership, and announcement activity defaults to 1. Only video tables enforce a 0/1 activity check.
- Image playlist, image membership, and announcement indexes support active-item reads. The newest active image playlist wins if more than one is active.
- A function-based unique index permits at most one active video playlist. Video memberships enforce deferrable uniqueness on (PLAYLIST_ID, VIDEO_ID) and (PLAYLIST_ID, DISPLAY_ORDER).
- Video files are served from HSU_VIDEO_DIR. The video table stores metadata and the image table stores image bytes.

[AddHsuWorkspacePermissions](../src/database/migrations/1798588800000-AddHsuWorkspacePermissions.ts) seeds Assignment and Reports view, directory create/edit/delete, and Content Admin management. Assignment mutations continue to use HSU Admin edit and directory view permissions.

[AddHsuAdminRole](../src/database/migrations/1798761600000-AddHsuAdminRole.ts) adds the `hsu-admin` role (rows only, no structure change) and grants it every HSU permission: admin view/edit, directory view/create/edit/delete, reports view, content manage, and priority ticket issuing. `npm run seed:hsu` adds the `hsu.admin` user, staff, announcements and sample media; it is example data for development only.

## Guidance Office

[CreateGuidanceTables](../src/database/migrations/1798848000000-CreateGuidanceTables.ts) creates 31 empty tables that copy the university database (Oracle 12.1, definitions exported 2026-12-25). Columns, lengths, constraint names, constraint states, and indexes match the source. The source has no foreign keys or triggers on these tables, so the links below are joins used by queries, not constraints. String lengths are in bytes.

The migration creates every table in the application's own schema. At the university they belong to three owners: `RHODYL` (`REF_BASIS`, `REF_BASISREF`, `REF_GIV`, `REF_OTHERREMARKS`, `REF_REASONREF`, `REF_REASON_G`, `REF_RECOMMDREF`, `REF_RECOMMEND`, `REF_REF`), `CHRISTIAN` (`REF_OTHERREMARKS_SUBMIT`), and `ORACLE` (the rest). [guidanceTable()](../src/guidance/guidance-tables.ts) picks the schema each query uses: the university owners when `NODE_ENV` is `production`, the connected user's own schema otherwise, unless a `GUIDANCE_SCHEMA_*` or `GUIDANCE_TABLE_SCHEMAS` setting names another. [GuidanceDatabase](../src/guidance/guidance-database.ts) runs those queries on the `GUIDANCE_DATABASE_*` connection when it is set, and on the application's connection otherwise. Migrations, seed scripts and audit records always use the application's database.

### Referrals and comments

```mermaid
erDiagram
    REFERAL |o..o{ REF_REASON : "IDNO + TERM, no FK"
    REFERAL |o..o{ REF_REF : "IDNO + TERM, no FK"
    REFERAL |o..o{ REF_REASON_G : "IDNO + TERM, no FK"
    REFERAL |o..o{ REF_RECOMMEND : "IDNO + TERM, no FK"
    REFERAL |o..o{ REF_BASIS : "IDNO + TERM, no FK"
    REFERAL |o..o{ REF_OTHERREMARKS : "IDNO + TERM, no FK"
    REFERAL |o..o{ REF_OTHERREMARKS_SUBMIT : "IDNO + TERM, no FK"
    REF_REASONREF |o..o{ REF_REF : "RFF_CD, no FK"
    REF_GIV |o..o{ REF_REASON_G : "GIV_CD, no FK"
    REF_RECOMMDREF |o..o{ REF_RECOMMEND : "REC_CD, no FK"
    REF_BASISREF |o..o{ REF_BASIS : "BAS_CD, no FK"
    COMENT |o..o{ STUD_COM : "COMM_CD, no FK"
    REFERAL {
        VARCHAR2(7) IDNO PK
        VARCHAR2(5) TERM PK
        VARCHAR2(30) REF_BY
        VARCHAR2(30) COUNSELOR
        DATE REFDATE
        VARCHAR2(3) DEG_CD
        NUMBER YEAR
        VARCHAR2(2000) REFREMARKS
    }
    REF_REASON {
        VARCHAR2(7) IDNO "key disabled, NOT NULL"
        VARCHAR2(5) TERM "key disabled, NOT NULL"
        NUMBER ACAD_DIFF
        NUMBER GIV_CD
        VARCHAR2(1000) OTHER
    }
    REF_REF {
        VARCHAR2(7) IDNO PK
        VARCHAR2(5) TERM PK
        NUMBER RFF_CD PK
    }
    REF_REASON_G {
        VARCHAR2(7) IDNO "NOT NULL"
        VARCHAR2(5) TERM "NOT NULL"
        NUMBER GIV_CD
    }
    REF_RECOMMEND {
        VARCHAR2(7) IDNO PK
        VARCHAR2(5) TERM PK
        NUMBER REC_CD PK
        VARCHAR2(50) REMARKS
    }
    REF_BASIS {
        VARCHAR2(7) IDNO PK
        VARCHAR2(5) TERM PK
        NUMBER BAS_CD PK
    }
    REF_OTHERREMARKS {
        VARCHAR2(7) IDNO "NOT NULL"
        VARCHAR2(5) TERM "NOT NULL"
        VARCHAR2(150) PRELIM1
        VARCHAR2(150) PRELIM2
        VARCHAR2(150) MIDTERM1
        VARCHAR2(150) MIDTERM2
    }
    REF_OTHERREMARKS_SUBMIT {
        NUMBER(9) IDNO "NOT NULL"
        VARCHAR2(5) TERM "NOT NULL"
        NUMBER(3) PRELIM
        NUMBER(3) MIDTERM
    }
    REF_REASONREF {
        NUMBER RFF_CD PK
        VARCHAR2(100) RFF_DESC
        VARCHAR2(20) RFF_SDESC
        VARCHAR2(10) RFF_VSDESC
    }
    REF_GIV {
        NUMBER GIV_CD
        VARCHAR2(50) GIV_DESC
        VARCHAR2(20) GIVSDESC
        VARCHAR2(10) GIVVSDESC
    }
    REF_RECOMMDREF {
        NUMBER REC_CD PK
        VARCHAR2(50) REC_DESC
        VARCHAR2(20) REC_SDESC
        VARCHAR2(10) REC_VSDESC
    }
    REF_BASISREF {
        NUMBER BAS_CD PK
        VARCHAR2(50) BAS_DESC
        VARCHAR2(20) BAS_SDESC
        VARCHAR2(10) BAS_VSDESC
    }
    STUD_COM {
        VARCHAR2(5) TERM PK
        VARCHAR2(7) IDNO PK
        NUMBER(3) COMM_CD PK
        VARCHAR2(10) COMM_ADD
        VARCHAR2(30) USERNAME
        VARCHAR2(1500) ADD_COMM
    }
    COMENT {
        NUMBER(3) COMM_CD PK
        VARCHAR2(200) COMM_DESC "NOT NULL"
        VARCHAR2(1) CAN_ENROL
        VARCHAR2(2) FG
        VARCHAR2(2) EF
        VARCHAR2(2) GS
        NUMBER(3) DEPT_CD
    }
```

- `REFERAL` allows one referral per student and term. `STUD_COM` allows one comment per student, category, and term.
- `REF_OTHERREMARKS`, `REF_OTHERREMARKS_SUBMIT`, `REF_REASON_G`, and `REF_GIV` have no key, and the key on `REF_REASON` is disabled. The database does not prevent duplicates in them.
- `REF_OTHERREMARKS_SUBMIT.IDNO` is a number, while every other `IDNO` is text. Joins must convert it, and it cannot hold leading zeros.

### Student and academic records

```mermaid
erDiagram
    STUDENT |o..o{ DEG_NOW : "IDNO, no FK"
    STUDENT |o..o{ DEG_HIST : "IDNO, no FK"
    STUDENT |o..o{ GRADE : "IDNO, no FK"
    STUDENT |o..o{ PACAD : "IDNO, no FK"
    DEGREE |o..o{ DEG_NOW : "DEG_CD, no FK"
    DEGREE |o..o{ DEG_HIST : "DEG_CD, no FK"
    COLLEGE |o..o{ DEGREE : "COLL_CD, no FK"
    DEGREE |o..o{ CURIQ : "DEG_CD, no FK"
    CURIQ |o..o{ STUDENT : "CURR_CD, no FK"
    NATION |o..o{ STUDENT : "NATION, no FK"
    CIVIL_STATUS |o..o{ STUDENT : "CVSTAT, no FK"
    RELIGION |o..o{ STUDENT : "REL_CD, no FK"
    CITY_TOWN |o..o{ STUDENT : "CT_CD, no FK"
    PROVINCE |o..o{ CITY_TOWN : "PRV_CD, no FK"
    SUBJECT |o..o{ GRADE : "SUBJ_CD, no FK"
    SUBJECT |o..o{ PACAD : "SUBJ_CD, no FK"
    S_COURSE |o..o{ SUBJECT : "SC_CD, no FK"
    UNIT |o..o{ SUBJECT : "UNIT_CD, no FK"
    CITY_TOWN {
        NUMBER(4) CT_CD PK
        VARCHAR2(35) CTY_TWN
        NUMBER(5) ZIP_CD
        NUMBER(3) PRV_CD
        VARCHAR2(1) CITY
    }
    CIVIL_STATUS {
        VARCHAR2(2) CS_CD PK
        VARCHAR2(25) CS_DESC "NOT NULL"
    }
    COLLEGE {
        VARCHAR2(1) COLL_CD PK
        VARCHAR2(70) COLLEGE
        VARCHAR2(45) DEAN
        VARCHAR2(9) RCNO
        VARCHAR2(22) ISSUED_AT
        DATE ISSUED_ON
        VARCHAR2(1) ACTING
        VARCHAR2(7) COLL_SDESC
        VARCHAR2(12) SSSIDNO
        VARCHAR2(12) PRCREGNO
        VARCHAR2(1) SKED_ACCESS
        VARCHAR2(11) TIN
    }
    CURIQ {
        NUMBER CURR_CD PK
        VARCHAR2(3) DEG_CD
        VARCHAR2(5) EFFECT_TERM
        VARCHAR2(1) CURENT
        VARCHAR2(1) STATUS
    }
    DEGREE {
        VARCHAR2(3) DEG_CD PK
        VARCHAR2(20) DEGREE
        VARCHAR2(100) LD_DEG
        VARCHAR2(50) MAJOR
        VARCHAR2(18) MINOR
        VARCHAR2(1) ACCRED
        NUMBER(4) ACRDYR
        VARCHAR2(1) STATUS
        VARCHAR2(1) BOARD_SWITCH
        VARCHAR2(1) COLL_CD
        NUMBER(2) DISC_CD
        VARCHAR2(80) COURSE
        NUMBER(3) DURATION
        VARCHAR2(1) UNIT_OF_DUR
        VARCHAR2(1) DEG_LEVEL
        CHAR(1) DEGCLAS
    }
    DEG_HIST {
        VARCHAR2(5) TERM
        VARCHAR2(7) IDNO
        VARCHAR2(3) DEG_CD
        NUMBER(1) YEAR
        VARCHAR2(1) STATUS
        DATE DEYT "default SYSDATE"
        VARCHAR2(1) AREA
        VARCHAR2(1) A_TERM
    }
    DEG_NOW {
        VARCHAR2(5) TERM PK
        VARCHAR2(7) IDNO PK
        VARCHAR2(3) DEG_CD PK
        NUMBER(1) YEAR PK
        VARCHAR2(1) STATUS
        DATE DEYT "default SYSDATE"
        VARCHAR2(1) AREA
        VARCHAR2(1) A_TERM
        VARCHAR2(1) ENROLLED
        VARCHAR2(1) ROTC_ONLY
    }
    GRADE {
        VARCHAR2(5) TERM PK
        VARCHAR2(7) IDNO PK
        NUMBER SUBJ_CD PK
        VARCHAR2(6) CLAS_CD
        VARCHAR2(5) OLD_GRD
        VARCHAR2(5) GRD_CD
        VARCHAR2(5) COMPLETE
        VARCHAR2(8) CRED_UNIT
        DATE DEYT
        DATE COMP_DTE
        VARCHAR2(1) SPECIAL_CARD
    }
    NATION {
        VARCHAR2(2) NATION_CD PK
        VARCHAR2(20) NATION_DESC "NOT NULL"
    }
    PACAD {
        VARCHAR2(5) TERM PK
        VARCHAR2(7) IDNO PK
        NUMBER SUBJ_CD PK
        VARCHAR2(6) CLAS_CD
        VARCHAR2(5) OLD_GRD
        VARCHAR2(5) GRD_CD
        VARCHAR2(5) COMPLETE
        VARCHAR2(8) CRED_UNIT
        DATE DEYT "default SYSDATE"
        DATE COMP_DTE
    }
    PROVINCE {
        NUMBER(3) PRV_CD PK
        VARCHAR2(21) PROV
        VARCHAR2(2) REG_CD
        VARCHAR2(3) GOV_BODY
    }
    RELIGION {
        VARCHAR2(2) REL_CD PK
        VARCHAR2(50) REL_DESC "NOT NULL"
    }
    SLU {
        VARCHAR2(25) REGISTRAR
        VARCHAR2(30) ASST_REG
        VARCHAR2(25) TREASURER
        VARCHAR2(10) ASST_TRE
        VARCHAR2(9) REG_RCNO
        VARCHAR2(22) REG_ISSUEDAT
        DATE REG_ISSUEDON
        VARCHAR2(25) LEGAL_OFFICER
        DATE LO_UNTIL
        VARCHAR2(15) LO_TIN
        VARCHAR2(11) LO_PTRNO
        DATE LO_PTRON
        VARCHAR2(11) LO_IBPOR
        DATE LO_IBPON
        VARCHAR2(5) CURRENT_TERM
        DATE SEM_DUE
        VARCHAR2(5) ENROLL_TERM
        VARCHAR2(7) IDSTART
        VARCHAR2(5) PREV_TERM
        VARCHAR2(1) AFTERCOMPLETION
        DATE CLASSSTART
        VARCHAR2(5) NEXT_TERM
        DATE ISSUE_GRADE
        VARCHAR2(5) MID_TERM
        VARCHAR2(5) TRIMESTER_TERM
        VARCHAR2(1) GRD_LOCKED
        VARCHAR2(1) GRD_PROCESS
        VARCHAR2(5) OTR_TERM
        VARCHAR2(34) PRESIDENT
        VARCHAR2(1) TRIGRD_PROC
        VARCHAR2(5) TRIOTR_TERM
        VARCHAR2(12) SSSIDNO
        VARCHAR2(1) CHRGNFULL
        DATE BALASOF
        CHAR(1) LOCKAC
        VARCHAR2(11) REG_TIN
        DATE RM_OPENED
        NUMBER(1) SHOW_PREV
        DATE CLASSEND
        VARCHAR2(5) COMPLETETERM
        DATE OAASOF
        VARCHAR2(1) EXAMPERIOD
        DATE CASHDATE
    }
    STUDENT {
        VARCHAR2(7) IDNO "key disabled"
        VARCHAR2(30) LAST "NOT NULL"
        VARCHAR2(50) FIRST "NOT NULL"
        VARCHAR2(20) MID
        DATE BDAY
        VARCHAR2(50) BPLACE
        VARCHAR2(1) SEX
        VARCHAR2(1) CVSTAT
        VARCHAR2(2) CITIZEN
        VARCHAR2(2) NATION
        VARCHAR2(2) REL_CD
        VARCHAR2(4) NCEE
        NUMBER(3) GSA
        NUMBER(4) NCEEYR
        VARCHAR2(50) STREET
        VARCHAR2(50) BRGY
        NUMBER(4) CT_CD
        NUMBER(4) ZIP_CD
        VARCHAR2(15) H_TEL
        VARCHAR2(100) B_ADDR
        VARCHAR2(15) B_TEL
        VARCHAR2(30) FATHER
        VARCHAR2(30) MOTHER
        VARCHAR2(50) FWORK
        VARCHAR2(50) MWORK
        VARCHAR2(30) GUARDN
        VARCHAR2(50) G_ADDR
        NUMBER TOT_GRD
        NUMBER(3) TOT_UNIT
        NUMBER CURR_CD
        DATE DEYT "default SYSDATE"
        VARCHAR2(1) SLU_EMP
        NUMBER CEENO
        VARCHAR2(1) PID
        VARCHAR2(15) CELLNO
        VARCHAR2(100) EMAILADDR
        VARCHAR2(30) SPOUSE_NM
        VARCHAR2(50) SPOUSE_ADDR
        VARCHAR2(15) SPOUSE_TEL
        VARCHAR2(1) STR_CODE
    }
    SUBJECT {
        NUMBER SUBJ_CD PK
        VARCHAR2(3) SC_CD "NOT NULL"
        VARCHAR2(3) LD_CD "NOT NULL"
        VARCHAR2(1) UNIT_CD
        VARCHAR2(1) PROFCD
        VARCHAR2(1) LABCD
        VARCHAR2(2) SUBHD
        VARCHAR2(3) SUB_T
        NUMBER(3) HRS
        VARCHAR2(1) DUR
        VARCHAR2(1) CLASF
        NUMBER(4) GRP_CD
        VARCHAR2(1) GCOL
        VARCHAR2(1) CHRGCD
        VARCHAR2(1) CHRGADD
        VARCHAR2(1) CHRGCL
        VARCHAR2(1) STARTGPD
    }
    S_COURSE {
        VARCHAR2(3) SC_CD PK
        VARCHAR2(20) SC_DESC "NOT NULL"
    }
    UNIT {
        VARCHAR2(1) UNIT_CD PK
        VARCHAR2(5) CHAR_UNIT
        NUMBER NUM_UNIT
    }
```

- The `STUDENT` key is disabled, but its unique index `STUDENT_PKIDNO` still rejects duplicate IDs. Its checks on `SEX`, `CVSTAT`, and upper-case names are disabled.
- `GRADE` has an enabled but not validated key on `IDNO`, `SUBJ_CD`, and `TERM`. `DEG_HIST` has a unique constraint on `IDNO`, `DEG_CD`, `YEAR`, `AREA`, and `TERM` instead of a key.
- `DEG_HIST` checks: `AREA` is P, T, or C; `A_TERM` is 3 or null; `YEAR` is 1 to 5. The `COLLEGE`, `DEGREE`, `SLU`, and `SUBJECT` checks list NULL among their allowed values, so Oracle never rejects a value.
- Unique indexes: `CIVIL_STATUS.CS_DESC`, `DEGREE.DEGREE`, `NATION.NATION_DESC`, `RELIGION.REL_DESC`, and `S_COURSE.SC_DESC`.

### Guidance permissions and lists

[AddGuidanceStudentPermissions](../src/database/migrations/1798934400000-AddGuidanceStudentPermissions.ts) seeds `guidance.students.search` and `guidance.basic-information.view` (rows only, no structure change) and grants them to `super-admin`. The Basic Information page needs both.

[AddGuidanceCommentPermissions](../src/database/migrations/1799020800000-AddGuidanceCommentPermissions.ts) does the same for `guidance.comments.view`, `guidance.comments.create`, and `guidance.comments.edit`. The Comments page needs `guidance.students.search` and `guidance.comments.view`; adding and editing need their own permission as well.

Comments are stored in `STUD_COM`, whose key allows one comment per student, category, and term. `USERNAME` keeps the original author when a comment is edited. Each add or edit also writes an `AUDITS` row with type `StudentComment` and tag `guidance`, which leaves out the category and the text.

[AddGuidanceReferralPermissions](../src/database/migrations/1799107200000-AddGuidanceReferralPermissions.ts) adds `guidance.referrals.view`, `guidance.referrals.create`, `guidance.referrals.edit`, and `guidance.referrals.delete` in the same way. The Referrals page needs `guidance.students.search` and `guidance.referrals.view`.

A referral is one `REFERAL` row plus its rows in `REF_REASON`, `REF_REF`, `REF_REASON_G`, `REF_RECOMMEND`, `REF_BASIS`, `REF_OTHERREMARKS`, and `REF_OTHERREMARKS_SUBMIT`, matched by `IDNO` and `TERM`. The application writes all eight in one transaction and replaces the detail rows on every save, which also clears rows left at that term by an incomplete save. New `REF_RECOMMEND.REMARKS` values repeat the course and year. Each add, edit, or delete writes an `AUDITS` row with type `StudentReferral` and tag `guidance`, without the referral's content.

[AddGuidanceReportPermission](../src/database/migrations/1799193600000-AddGuidanceReportPermission.ts) adds `guidance.reports.view` in the same way. Reports read the referral tables directly; there is no report table or view. Each row of `REF_REF` counts once for every `DEG_NOW` row with the referral's `IDNO`, `TERM`, and `DEG_CD`, so the counts are not numbers of students. A referral is left out unless it has a five-digit term, a reason with both `RFF_DESC` and `RFF_SDESC`, a matching `DEG_NOW` row, and a degree whose college has a `COLL_SDESC`.

`npm run seed:guidance` loads the dropdown lists into `REF_REASONREF`, `REF_GIV`, `REF_BASISREF`, `REF_RECOMMDREF`, and `COMENT` (department 61). Staff names and email addresses in `COMENT` are placeholders, so it is for development only.

`npm run seed:guidance-students` adds five made-up students (`9900001` to `9900005`) and eight referrals for three of them for development. Run `seed:guidance` first. It skips students and referrals that already exist and refuses to run in production.
