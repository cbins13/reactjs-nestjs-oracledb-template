import { Repository } from 'typeorm';
import { Role } from './entities/role.entity';
import { UserRole } from './entities/user-role.entity';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
export declare class RolesService {
    private readonly roleRepo;
    private readonly userRoleRepo;
    constructor(roleRepo: Repository<Role>, userRoleRepo: Repository<UserRole>);
    create(dto: CreateRoleDto): Promise<Role>;
    findAll(): Promise<Role[]>;
    findOne(id: number): Promise<Role>;
    update(id: number, dto: UpdateRoleDto): Promise<Role>;
    remove(id: number): Promise<void>;
    assignToUser(roleId: number, userId: number): Promise<UserRole>;
    removeFromUser(roleId: number, userId: number): Promise<void>;
    getUsersForRole(roleId: number): Promise<UserRole[]>;
}
