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
import { SysModulesService } from './sys-modules.service';
import { CreateSysModuleDto } from './dto/create-sys-module.dto';
import { UpdateSysModuleDto } from './dto/update-sys-module.dto';
import { AssignModuleDto } from './dto/assign-module.dto';
import { SysModule } from './entities/sys-module.entity';
import { RoleModule } from './entities/role-module.entity';

@ApiTags('sys-modules')
@ApiBearerAuth('access-token')
@Controller('sys-modules')
export class SysModulesController {
  constructor(private readonly service: SysModulesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a system module' })
  @ApiCreatedResponse({ type: SysModule })
  create(@Body() dto: CreateSysModuleDto): Promise<SysModule> {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all system modules (with parent category)' })
  @ApiOkResponse({ type: [SysModule] })
  findAll(): Promise<SysModule[]> {
    return this.service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a system module by ID' })
  @ApiOkResponse({ type: SysModule })
  @ApiNotFoundResponse({ description: 'SysModule not found' })
  findOne(@Param('id', ParseIntPipe) id: number): Promise<SysModule> {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a system module (partial update)' })
  @ApiOkResponse({ type: SysModule })
  @ApiNotFoundResponse({ description: 'SysModule not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSysModuleDto,
  ): Promise<SysModule> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a system module' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'SysModule not found' })
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }

  // ── ROLE_MODULE sub-resource ──────────────────────────────

  @Post(':id/roles')
  @ApiOperation({ summary: 'Assign a role to this module with CTRL permissions (ROLE_MODULE)' })
  @ApiCreatedResponse({ type: RoleModule })
  assignRole(
    @Param('id', ParseIntPipe) moduleId: number,
    @Body() dto: AssignModuleDto,
  ): Promise<RoleModule> {
    return this.service.assignToRole(moduleId, dto.roleId, dto.ctrl);
  }

  @Get(':id/roles')
  @ApiOperation({ summary: 'List all roles that have access to this module' })
  @ApiOkResponse({ type: [RoleModule] })
  getRolesForModule(@Param('id', ParseIntPipe) moduleId: number): Promise<RoleModule[]> {
    return this.service.getRolesForModule(moduleId);
  }

  @Delete(':id/roles/:roleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a role-module permission assignment' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Assignment not found' })
  removeRole(
    @Param('id', ParseIntPipe) moduleId: number,
    @Param('roleId', ParseIntPipe) roleId: number,
  ): Promise<void> {
    return this.service.removeFromRole(moduleId, roleId);
  }
}
