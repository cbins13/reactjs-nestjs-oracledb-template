import { User } from '../../users/entities/user.entity';
import { Role } from './role.entity';
export declare class UserRole {
    userId: number;
    roleId: number;
    createdon: Date;
    updatedon: Date;
    user: User;
    role: Role;
}
