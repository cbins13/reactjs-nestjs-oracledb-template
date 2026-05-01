import { ModuleCategory } from '../../module-categories/entities/module-category.entity';
import { RoleModule } from './role-module.entity';
export declare class SysModule {
    id: number;
    code: string;
    name: string;
    route: string;
    status: string;
    moduleCategoryId: number;
    createdon: Date;
    updatedon: Date;
    moduleCategory: ModuleCategory;
    roleModules: RoleModule[];
}
