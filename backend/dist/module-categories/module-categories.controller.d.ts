import { ModuleCategoriesService } from './module-categories.service';
import { CreateModuleCategoryDto } from './dto/create-module-category.dto';
import { UpdateModuleCategoryDto } from './dto/update-module-category.dto';
import { ModuleCategory } from './entities/module-category.entity';
export declare class ModuleCategoriesController {
    private readonly service;
    constructor(service: ModuleCategoriesService);
    create(dto: CreateModuleCategoryDto): Promise<ModuleCategory>;
    findAll(): Promise<ModuleCategory[]>;
    findOne(id: number): Promise<ModuleCategory>;
    update(id: number, dto: UpdateModuleCategoryDto): Promise<ModuleCategory>;
    remove(id: number): Promise<void>;
}
