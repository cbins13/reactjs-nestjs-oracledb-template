import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ModuleCategory } from './entities/module-category.entity';
import { CreateModuleCategoryDto } from './dto/create-module-category.dto';
import { UpdateModuleCategoryDto } from './dto/update-module-category.dto';

@Injectable()
export class ModuleCategoriesService {
  constructor(
    @InjectRepository(ModuleCategory)
    private readonly repo: Repository<ModuleCategory>,
  ) {}

  create(dto: CreateModuleCategoryDto): Promise<ModuleCategory> {
    return this.repo.save(this.repo.create(dto));
  }

  findAll(): Promise<ModuleCategory[]> {
    return this.repo.find({ order: { sortOrder: 'ASC' } });
  }

  async findOne(id: number): Promise<ModuleCategory> {
    const cat = await this.repo.findOneBy({ id });
    if (!cat) throw new NotFoundException(`ModuleCategory #${id} not found`);
    return cat;
  }

  async update(id: number, dto: UpdateModuleCategoryDto): Promise<ModuleCategory> {
    const cat = await this.findOne(id);
    return this.repo.save(Object.assign(cat, dto));
  }

  async remove(id: number): Promise<void> {
    await this.repo.remove(await this.findOne(id));
  }
}
