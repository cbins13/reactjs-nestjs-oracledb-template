import { UserRole } from '../../roles/entities/user-role.entity';
export declare class User {
    id: number;
    username: string;
    password: string;
    displayname: string;
    userstatus: string;
    archived: number;
    createdon: Date;
    updatedon: Date;
    userRoles: UserRole[];
}
