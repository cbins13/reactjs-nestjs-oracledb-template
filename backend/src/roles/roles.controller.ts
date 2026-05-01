import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignRoleDto } from './dto/assign-role.dto';
import { Role } from './entities/role.entity';
import { UserRole } from './entities/user-role.entity';

@ApiTags('roles')
@ApiBearerAuth('access-token')
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new role' })
  @ApiCreatedResponse({ type: Role })
  create(@Body() dto: CreateRoleDto): Promise<Role> {
    return this.rolesService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all roles' })
  @ApiOkResponse({ type: [Role] })
  findAll(): Promise<Role[]> {
    return this.rolesService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a role by ID' })
  @ApiOkResponse({ type: Role })
  @ApiNotFoundResponse({ description: 'Role not found' })
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Role> {
    return this.rolesService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a role (partial update)' })
  @ApiOkResponse({ type: Role })
  @ApiNotFoundResponse({ description: 'Role not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
  ): Promise<Role> {
    return this.rolesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a role' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Role not found' })
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.rolesService.remove(id);
  }

  // ── USER_ROLE sub-resource ────────────────────────────────

  @Post(':id/users')
  @ApiOperation({ summary: 'Assign a user to this role (USER_ROLE)' })
  @ApiCreatedResponse({ type: UserRole, description: 'User-role assignment created' })
  assignUser(
    @Param('id', ParseIntPipe) roleId: number,
    @Body() dto: AssignRoleDto,
  ): Promise<UserRole> {
    return this.rolesService.assignToUser(roleId, dto.userId);
  }

  @Get(':id/users')
  @ApiOperation({ summary: 'List all users assigned to this role' })
  @ApiOkResponse({ type: [UserRole] })
  getUsersForRole(@Param('id', ParseIntPipe) roleId: number): Promise<UserRole[]> {
    return this.rolesService.getUsersForRole(roleId);
  }

  @Delete(':id/users/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a user from this role (USER_ROLE)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Assignment not found' })
  removeUser(
    @Param('id', ParseIntPipe) roleId: number,
    @Param('userId', ParseIntPipe) userId: number,
  ): Promise<void> {
    return this.rolesService.removeFromUser(roleId, userId);
  }
}
