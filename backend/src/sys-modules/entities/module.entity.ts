/**
 * ERD table **MODULE** — functional modules (codes, routes, status, FK to MODULE_CATEGORY).
 *
 * The entity class is exported from this package as {@link SysModule}. It is not named
 * `Module` because that identifier conflicts with `@nestjs/common`’s `Module` decorator
 * in almost every NestJS source file.
 *
 * @see SysModule — TypeORM mapping for `dev.MODULE`
 */
export { SysModule } from './sys-module.entity';
