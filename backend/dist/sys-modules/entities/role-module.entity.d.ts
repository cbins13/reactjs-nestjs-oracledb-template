import { Role } from '../../roles/entities/role.entity';
import { SysModule } from './sys-module.entity';
export declare class RoleModule {
    roleId: number;
    moduleId: number;
    ctrl: string;
    createdon: Date;
    updatedon: Date;
    role: Role;
    sysModule: SysModule;
}
