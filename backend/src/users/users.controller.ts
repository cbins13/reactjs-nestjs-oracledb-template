import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Req,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '../access-control/decorators/require-permissions.decorator';
import type { Request } from 'express';
import { auditContext } from '../audits/audit-context';
import { BulkIdsDto, type BulkDeleteResult } from '../common/bulk-delete';
import { UsersService, UserPage, UserWithRoles } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { User } from './entities/user.entity';

@ApiTags('users')
@ApiBearerAuth('access-token')
@ApiForbiddenResponse({ description: 'Missing the users.manage permission' })
@RequirePermissions('users.manage')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new user account' })
  @ApiCreatedResponse({ type: User, description: 'User created successfully' })
  create(@Body() dto: CreateUserDto, @Req() req: Request): Promise<User> {
    return this.usersService.create(dto, auditContext(req));
  }

  @Get()
  @ApiOperation({ summary: 'List users (paged, searchable) with their role names' })
  @ApiOkResponse({ description: '{ items, total, page, limit }; each item is a user plus roles: string[]' })
  findAll(@Query() query: ListUsersQueryDto): Promise<UserPage> {
    return this.usersService.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single user by ID' })
  @ApiOkResponse({ type: User })
  @ApiNotFoundResponse({ description: 'User not found' })
  findOne(@Param('id', ParseIntPipe) id: number): Promise<UserWithRoles> {
    return this.usersService.findOneWithRoles(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update user fields (partial update)' })
  @ApiOkResponse({ type: User })
  @ApiNotFoundResponse({ description: 'User not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @Req() req: Request,
  ): Promise<User> {
    return this.usersService.update(id, dto, auditContext(req));
  }

  @Post('bulk-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete several users: all of them, or none if one cannot be deleted' })
  @ApiOkResponse({ description: '{ deleted }' })
  removeMany(@Body() { ids }: BulkIdsDto, @Req() req: Request): Promise<BulkDeleteResult> {
    return this.usersService.removeMany(ids, auditContext(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a user' })
  @ApiNoContentResponse({ description: 'User deleted' })
  @ApiNotFoundResponse({ description: 'User not found' })
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: Request): Promise<void> {
    return this.usersService.remove(id, auditContext(req));
  }
}
