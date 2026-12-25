import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Post, Put, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { auditContext } from '../audits/audit-context';
import { BulkIdsDto, type BulkDeleteResult } from '../common/bulk-delete';
import { RequirePermissions } from './decorators/require-permissions.decorator';
import { CreateRoleDto, SetUserRolesDto, UpdateRoleDto } from './dto/role.dto';
import { Permission } from './entities/permission.entity';
import { Role } from './entities/role.entity';
import { RoleView, RolesService } from './roles.service';

@ApiTags('roles')
@ApiBearerAuth('access-token')
@ApiForbiddenResponse({ description: 'Missing the roles.manage permission' })
@RequirePermissions('roles.manage')
@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @ApiOperation({ summary: 'List roles with their permissions and how many users hold each' })
  list(): Promise<RoleView[]> {
    return this.roles.list();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one role' })
  @ApiNotFoundResponse({ description: 'Role not found' })
  findOne(@Param('id', ParseIntPipe) id: number): Promise<RoleView> {
    return this.roles.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a role' })
  @ApiConflictResponse({ description: 'A role with that name exists' })
  create(@Body() dto: CreateRoleDto, @Req() req: Request): Promise<RoleView> {
    return this.roles.create(dto, auditContext(req));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Rename a role and/or replace its permissions' })
  @ApiNotFoundResponse({ description: 'Role not found' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRoleDto, @Req() req: Request): Promise<RoleView> {
    return this.roles.update(id, dto, auditContext(req));
  }

  @Post('bulk-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete several roles: all of them, or none if one is built in or still assigned' })
  @ApiOkResponse({ description: '{ deleted }' })
  @ApiConflictResponse({ description: 'A role is still assigned to users' })
  removeMany(@Body() { ids }: BulkIdsDto, @Req() req: Request): Promise<BulkDeleteResult> {
    return this.roles.removeMany(ids, auditContext(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a role that no user holds' })
  @ApiNoContentResponse({ description: 'Role deleted' })
  @ApiConflictResponse({ description: 'The role is still assigned to users' })
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: Request): Promise<void> {
    return this.roles.remove(id, auditContext(req));
  }
}

@ApiTags('roles')
@ApiBearerAuth('access-token')
@ApiForbiddenResponse({ description: 'Missing the roles.manage permission' })
@RequirePermissions('roles.manage')
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @ApiOperation({ summary: 'List every permission that can be granted to a role' })
  @ApiOkResponse({ type: [Permission] })
  list(): Promise<Permission[]> {
    return this.roles.listPermissions();
  }
}

@ApiTags('roles')
@ApiBearerAuth('access-token')
@Controller('users/:id/roles')
export class UserRolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @RequirePermissions('users.manage')
  @ApiOperation({ summary: 'Roles assigned to a user' })
  @ApiForbiddenResponse({ description: 'Missing the users.manage permission' })
  @ApiOkResponse({ type: [Role] })
  list(@Param('id', ParseIntPipe) id: number): Promise<Role[]> {
    return this.roles.userRoles(id);
  }

  @Put()
  @RequirePermissions('users.manage', 'roles.manage')
  @ApiOperation({ summary: 'Replace the roles assigned to a user' })
  @ApiForbiddenResponse({ description: 'Missing users.manage or roles.manage' })
  @ApiConflictResponse({ description: 'Would remove the last super-admin' })
  set(@Param('id', ParseIntPipe) id: number, @Body() dto: SetUserRolesDto, @Req() req: Request): Promise<Role[]> {
    return this.roles.setUserRoles(id, dto.roleIds, auditContext(req));
  }
}
