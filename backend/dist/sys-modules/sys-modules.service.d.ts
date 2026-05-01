import { Repository } from 'typeorm';
import { SysModule } from './entities/sys-module.entity';
import { RoleModule } from './entities/role-module.entity';
import { CreateSysModuleDto } from './dto/create-sys-module.dto';
import { UpdateSysModuleDto } from './dto/update-sys-module.dto';
export declare class SysModulesService {
    private readonly moduleRepo;
    private readonly roleModuleRepo;
    constructor(moduleRepo: Repository<SysModule>, roleModuleRepo: Repository<RoleModule>);
    create(dto: CreateSysModuleDto): Promise<SysModule>;
    findAll(): Promise<SysModule[]>;
    findOne(id: number): Promise<SysModule>;
    update(id: number, dto: UpdateSysModuleDto): Promise<SysModule>;
    remove(id: number): Promise<void>;
    assignToRole(moduleId: number, roleId: number, ctrl?: string): Promise<RoleModule>;
    removeFromRole(moduleId: number, roleId: number): Promise<void>;
    getRolesForModule(moduleId: number): Promise<RoleModule[]>;
}
