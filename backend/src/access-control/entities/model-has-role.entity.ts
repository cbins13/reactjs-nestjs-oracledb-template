import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Role } from './role.entity';

@Entity('MODEL_HAS_ROLES')
export class ModelHasRole {
  @PrimaryColumn({ name: 'ROLE_ID', type: 'number' })
  roleId: number;

  @PrimaryColumn({ name: 'MODEL_TYPE', type: 'nvarchar2', length: 255 })
  modelType: string;

  @PrimaryColumn({ name: 'MODEL_ID', type: 'number' })
  modelId: number;

  @ManyToOne(() => Role, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ROLE_ID' })
  role: Role;
}
