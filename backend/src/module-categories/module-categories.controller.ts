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
import { ModuleCategoriesService } from './module-categories.service';
import { CreateModuleCategoryDto } from './dto/create-module-category.dto';
import { UpdateModuleCategoryDto } from './dto/update-module-category.dto';
import { ModuleCategory } from './entities/module-category.entity';

@ApiTags('module-categories')
@ApiBearerAuth('access-token')
@Controller('module-categories')
export class ModuleCategoriesController {
  constructor(private readonly service: ModuleCategoriesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a module category' })
  @ApiCreatedResponse({ type: ModuleCategory })
  create(@Body() dto: CreateModuleCategoryDto): Promise<ModuleCategory> {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all module categories (ordered by SORT_ORDER)' })
  @ApiOkResponse({ type: [ModuleCategory] })
  findAll(): Promise<ModuleCategory[]> {
    return this.service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a module category by ID' })
  @ApiOkResponse({ type: ModuleCategory })
  @ApiNotFoundResponse({ description: 'ModuleCategory not found' })
  findOne(@Param('id', ParseIntPipe) id: number): Promise<ModuleCategory> {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a module category (partial update)' })
  @ApiOkResponse({ type: ModuleCategory })
  @ApiNotFoundResponse({ description: 'ModuleCategory not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateModuleCategoryDto,
  ): Promise<ModuleCategory> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a module category' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'ModuleCategory not found' })
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}
