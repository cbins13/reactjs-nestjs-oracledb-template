import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignRoleDto } from './dto/assign-role.dto';
import { Role } from './entities/role.entity';
import { UserRole } from './entities/user-role.entity';
export declare class RolesController {
    private readonly rolesService;
    constructor(rolesService: RolesService);
    create(dto: CreateRoleDto): Promise<Role>;
    findAll(): Promise<Role[]>;
    findOne(id: number): Promise<Role>;
    update(id: number, dto: UpdateRoleDto): Promise<Role>;
    remove(id: number): Promise<void>;
    assignUser(roleId: number, dto: AssignRoleDto): Promise<UserRole>;
    getUsersForRole(roleId: number): Promise<UserRole[]>;
    removeUser(roleId: number, userId: number): Promise<void>;
}
