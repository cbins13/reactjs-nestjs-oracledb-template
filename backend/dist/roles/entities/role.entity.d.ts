import { UserRole } from './user-role.entity';
import { RoleModule } from '../../sys-modules/entities/role-module.entity';
export declare class Role {
    id: number;
    code: string;
    name: string;
    status: string;
    createdon: Date;
    updatedon: Date;
    userRoles: UserRole[];
    roleModules: RoleModule[];
}
