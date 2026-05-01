import { SysModulesService } from './sys-modules.service';
import { CreateSysModuleDto } from './dto/create-sys-module.dto';
import { UpdateSysModuleDto } from './dto/update-sys-module.dto';
import { AssignModuleDto } from './dto/assign-module.dto';
import { SysModule } from './entities/sys-module.entity';
import { RoleModule } from './entities/role-module.entity';
export declare class SysModulesController {
    private readonly service;
    constructor(service: SysModulesService);
    create(dto: CreateSysModuleDto): Promise<SysModule>;
    findAll(): Promise<SysModule[]>;
    findOne(id: number): Promise<SysModule>;
    update(id: number, dto: UpdateSysModuleDto): Promise<SysModule>;
    remove(id: number): Promise<void>;
    assignRole(moduleId: number, dto: AssignModuleDto): Promise<RoleModule>;
    getRolesForModule(moduleId: number): Promise<RoleModule[]>;
    removeRole(moduleId: number, roleId: number): Promise<void>;
}
