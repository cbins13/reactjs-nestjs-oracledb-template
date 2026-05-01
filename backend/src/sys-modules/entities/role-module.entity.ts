import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Role } from '../../roles/entities/role.entity';
import { SysModule } from './sys-module.entity';

@Entity('ROLE_MODULE')
export class RoleModule {
  @PrimaryColumn({ name: 'ROLE_ID', type: 'number' })
  @ApiProperty({ example: 1 })
  roleId: number;

  @PrimaryColumn({ name: 'MODULE_ID', type: 'number' })
  @ApiProperty({ example: 1 })
  moduleId: number;

  @Column({ name: 'CTRL', type: 'varchar2', length: 100, nullable: true })
  @ApiPropertyOptional({
    example: 'CRUD',
    description: 'Permission control string — combine C=Create R=Read U=Update D=Delete',
  })
  ctrl: string;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  updatedon: Date;

  @ManyToOne(() => Role, (role) => role.roleModules)
  @JoinColumn({ name: 'ROLE_ID' })
  role: Role;

  @ManyToOne(() => SysModule, (m) => m.roleModules)
  @JoinColumn({ name: 'MODULE_ID' })
  sysModule: SysModule;
}
