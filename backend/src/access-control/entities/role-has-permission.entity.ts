import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Permission } from './permission.entity';
import { Role } from './role.entity';

@Entity('ROLE_HAS_PERMISSIONS')
export class RoleHasPermission {
  @PrimaryColumn({ name: 'PERMISSION_ID', type: 'number' })
  permissionId: number;

  @PrimaryColumn({ name: 'ROLE_ID', type: 'number' })
  roleId: number;

  @ManyToOne(() => Permission, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'PERMISSION_ID' })
  permission: Permission;

  @ManyToOne(() => Role, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ROLE_ID' })
  role: Role;
}
