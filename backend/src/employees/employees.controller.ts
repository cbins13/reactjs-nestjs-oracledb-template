import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { RequirePermissions } from '../access-control/decorators/require-permissions.decorator';
import { auditContext } from '../audits/audit-context';
import { BulkIdsDto, type BulkDeleteResult } from '../common/bulk-delete';
import { CreateEmployeeDto, ListEmployeesQueryDto, UpdateEmployeeDto } from './employee.dto';
import { Employee } from './employee.entity';
import { EmployeePage, EmployeesService } from './employees.service';

@ApiTags('employees')
@ApiBearerAuth('access-token')
@ApiForbiddenResponse({ description: 'Missing the required employees permission' })
@RequirePermissions('employees.view') // Applies to every endpoint that does not set its own.
@Controller('employees')
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  @ApiOperation({ summary: 'List employees in your organization (paged, searchable)' })
  @ApiOkResponse({ description: '{ items, total, page, limit }' })
  list(@Query() query: ListEmployeesQueryDto, @Req() req: Request): Promise<EmployeePage> {
    return this.employees.list(query, auditContext(req));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one employee' })
  @ApiOkResponse({ type: Employee })
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: Request): Promise<Employee> {
    return this.employees.findOne(id, auditContext(req));
  }

  @Post()
  @RequirePermissions('employees.create')
  @ApiOperation({ summary: 'Add an employee to your organization' })
  @ApiCreatedResponse({ type: Employee })
  create(@Body() dto: CreateEmployeeDto, @Req() req: Request): Promise<Employee> {
    return this.employees.create(dto, auditContext(req));
  }

  @Patch(':id')
  @RequirePermissions('employees.update')
  @ApiOperation({ summary: 'Change an employee (only the fields sent)' })
  @ApiOkResponse({ type: Employee })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateEmployeeDto, @Req() req: Request): Promise<Employee> {
    return this.employees.update(id, dto, auditContext(req));
  }

  @Post('bulk-delete')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('employees.delete')
  @ApiOperation({ summary: 'Delete several employees: all of them, or none if one cannot be deleted' })
  @ApiOkResponse({ description: '{ deleted }' })
  removeMany(@Body() { ids }: BulkIdsDto, @Req() req: Request): Promise<BulkDeleteResult> {
    return this.employees.removeMany(ids, auditContext(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('employees.delete')
  @ApiOperation({ summary: 'Delete an employee' })
  @ApiNoContentResponse()
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: Request): Promise<void> {
    return this.employees.remove(id, auditContext(req));
  }
}
