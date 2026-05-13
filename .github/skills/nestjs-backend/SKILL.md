---
name: nestjs-backend
description: Implementation guide for NestJS agents working on auth, authorization, Oracle/TypeORM patterns, and new REST resources.
---

# NestJS Backend - Coding Agent Skill

## Authentication

Use the existing JWT + refresh-token model. Access tokens are short-lived JWTs; refresh tokens are opaque, rotating session secrets stored only as SHA-256 hashes in Oracle.

### Follow the current contract

- Login endpoint: `POST /api/auth/login`
- Refresh endpoint: `POST /api/auth/refresh`
- Logout endpoint: `POST /api/auth/logout`
- Profile endpoint: `GET /api/auth/profile`
- Access token transport: JSON body field `access_token` and `Authorization: Bearer <token>` header
- Refresh token transport: `httpOnly` cookie named `refresh_token`

### Build around the global auth guard

`AuthGuard` is registered globally. For protected routes:

1. Require a Bearer token unless the route is marked `@Public()`.
2. Let the guard verify the JWT with the same secret used for signing.
3. Read the decoded payload from `req.user` in downstream guards and controllers.

Use `@Public()` only for endpoints that must work without an access token, such as login and refresh. Do not combine `@Public()` with module enforcement that depends on `req.user`.

### Keep the JWT payload stable

The payload must contain:

- `sub` for the user id
- `username`
- `roles` as database role codes from `ROLE.CODE`

When you add authentication logic, preserve those fields so the existing authorization guards keep working.

### Respect refresh-token rotation

Refresh tokens are not JWTs. Generate them server-side, store only the hash, and rotate them on every refresh.

- Use the existing cookie settings in `AuthController.cookieOptions()`.
- Keep the cookie path limited to `/auth/refresh`.
- Clear the cookie on logout or when refresh is missing/invalid.
- Revoke the refresh-token family on reuse, expiry, or logout.

### Implementation cues

- Load `JWT_SECRET_KEY` from the environment.
- Preserve the current `15m` access-token expiry.
- Preserve the current `7 day` refresh-cookie lifetime.
- If you add new auth flows, keep rate-limit behavior consistent with the existing auth rate-limit service.

## Authorization

Authorization is layered. Keep the current guard order and metadata behavior intact:

1. `AuthGuard` authenticates the request and sets `req.user`.
2. `RolesGuard` enforces `@Roles(...)` when present.
3. `ModulePermissionsGuard` enforces `@RequireModule('MODULE_CODE')` when present.

### Role checks

Roles are loaded from Oracle, embedded into the JWT, and compared against `ROLE.CODE` values.

Use the existing decorator style:

```ts
import { Roles } from 'src/roles/decorators/roles.decorator';

@Roles('ADMINISTRATOR')
@Controller('some-resource')
export class SomeResourceController {}
```

Rules to keep:

- Prefer database role codes, not lowercase aliases.
- If no `@Roles(...)` metadata exists, the route remains open to any authenticated user.
- If `@Roles(...)` exists, require at least one matching role code.

### Module permissions

Use module permissions only when the route should be tied to a backend module code.

```ts
import { RequireModule } from 'src/auth/decorators/require-module.decorator';

@RequireModule('PERSONS')
@Controller('person')
export class PersonController {}
```

Method-to-control mapping is fixed:

- `GET` and `HEAD` -> `VIEW`
- `POST` -> `CREATE`
- `PUT` and `PATCH` -> `EDIT`
- `DELETE` -> `DELETE`

When you introduce a new module-protected resource, make sure `MODULE.CODE` and `ROLE_MODULE.CTRL` seed data match the code you place in `@RequireModule(...)`.

### Important caveat

`@Public()` only skips JWT authentication. It does not remove downstream guards. Do not attach `@RequireModule(...)` to a public route unless the request still has a valid `req.user` from another path, which is not the normal case.

## Database Patterns

Oracle is the primary database. The backend expects schema-qualified entities and migration-aware DDL.

### Use the established schema helpers

- Entities should use `ORACLE_APP_SCHEMA.SCHEMA_1` by default.
- Additional schemas can use `SCHEMA_2`, `SCHEMA_3`, and so on when the code explicitly requires them.
- Migration code should import the schema helper from `src/config/oracle-app-schema.ts` and interpolate the schema name into quoted Oracle identifiers.

### Keep TypeORM and Oracle aligned

- Declare uppercase Oracle column names explicitly in entity metadata.
- Use `autoLoadEntities: true` to pick up new entities through module registration.
- Keep `typeorm.datasource.ts` as the CLI-only datasource for migration commands.
- Use `npm run migration:show`, `npm run migration:run`, `npm run migration:revert`, and `npm run migration:run:one -- <NameOrPrefix>` for migration workflows.

### Prefer idempotent migration blocks

When you add Oracle DDL, wrap create/drop operations so repeated runs do not fail on already-existing or already-dropped objects.

```ts
BEGIN
  EXECUTE IMMEDIATE q'[CREATE TABLE "..."."MY_TABLE" (...)]';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE != -955 THEN
      RAISE;
    END IF;
END;
```

Common Oracle codes to preserve in migration logic:

- `-955` for object already exists
- `-942` for table does not exist
- `-2289` for missing sequence
- `-4080` for missing trigger

### Match runtime driver behavior

- Thick mode is the default compatibility path when Oracle client libraries are available.
- Thin mode is allowed when client libraries are absent or explicitly disabled.
- Keep runtime and CLI datasource behavior consistent with the existing env keys for driver mode and client library location.

### Entity shape guidance

Use TypeORM decorators that reflect the Oracle table exactly:

- `@Entity({ schema: ORACLE_APP_SCHEMA.SCHEMA_1, name: 'TABLE_NAME' })`
- `@PrimaryColumn({ name: 'ID', type: 'number' })` for read-only or legacy keys
- `@PrimaryGeneratedColumn({ type: 'number', name: 'ID', generationStrategy: 'identity' })` only when the API writes new rows and the table uses identity generation

## Adding a New REST Resource

Build new table-backed resources the same way as the existing `person` and `users` modules. Start with the resource contract, then wire entity, service, controller, module, and migration.

### Create the resource structure

Create:

- `src/<resource>/<resource>.module.ts`
- `src/<resource>/<resource>.controller.ts`
- `src/<resource>/<resource>.service.ts`
- `src/<resource>/entities/<resource>.entity.ts`
- `src/<resource>/dto/<resource>-response.dto.ts`
- `src/migrations/<timestamp>-Create<TableName>Table.ts`

### Use the existing controller shape

Keep the controller minimal and explicit:

```ts
@ApiTags('resource')
@ApiBearerAuth('access-token')
@Controller('resource')
export class ResourceController {
  @Get()
  findAll(): Promise<ResourceResponseDto[]> {}

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<ResourceResponseDto> {}
}
```

For protected resources, keep the global JWT guard in mind. If the module should be permissioned, add `@RequireModule('MODULE_CODE')` to the controller.

### Keep the service and DTO simple

- Service methods should map entities to response DTOs explicitly.
- `findAll()` should return a stable order.
- `findById()` should return `null` when no row exists.
- Controller methods should throw `NotFoundException` on missing records.

### Register the module

Import the new module into `AppModule` and let `autoLoadEntities` register the entity metadata. Do not hand-wire the entity separately unless you have a specific reason.

### Add the migration

Use the current Oracle migration style:

1. Quote Oracle identifiers.
2. Use idempotent DDL blocks.
3. Keep class names and file names aligned.
4. Verify the table shape against the entity before shipping.

### Preserve the API contract

- Keep route names lowercase and resource-oriented.
- Keep Swagger tags, bearer auth metadata, and response DTOs in sync with the controller.
- If the resource needs module control, ensure the matching Oracle seed data exists before relying on it.
- If you add write endpoints later, revisit the primary-key generation strategy and input validation before exposing them.