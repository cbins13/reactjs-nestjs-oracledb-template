import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Permission } from './permission.entity';

@Entity('MODEL_HAS_PERMISSIONS')
export class ModelHasPermission {
  @PrimaryColumn({ name: 'PERMISSION_ID', type: 'number' })
  permissionId: number;

  @PrimaryColumn({ name: 'MODEL_TYPE', type: 'nvarchar2', length: 255 })
  modelType: string;

  @PrimaryColumn({ name: 'MODEL_ID', type: 'number' })
  modelId: number;

  @ManyToOne(() => Permission, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'PERMISSION_ID' })
  permission: Permission;
}
