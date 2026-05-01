import { Repository } from 'typeorm';
import { ModuleCategory } from './entities/module-category.entity';
import { CreateModuleCategoryDto } from './dto/create-module-category.dto';
import { UpdateModuleCategoryDto } from './dto/update-module-category.dto';
export declare class ModuleCategoriesService {
    private readonly repo;
    constructor(repo: Repository<ModuleCategory>);
    create(dto: CreateModuleCategoryDto): Promise<ModuleCategory>;
    findAll(): Promise<ModuleCategory[]>;
    findOne(id: number): Promise<ModuleCategory>;
    update(id: number, dto: UpdateModuleCategoryDto): Promise<ModuleCategory>;
    remove(id: number): Promise<void>;
}
