import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserRole } from './user-role.entity';
import { RoleModule } from '../../sys-modules/entities/role-module.entity';

@Entity('ROLE')
export class Role {
  @PrimaryGeneratedColumn({ type: 'number', name: 'ID' })
  @ApiProperty({ example: 1 })
  id: number;

  @Column({ name: 'CODE', type: 'nvarchar2', length: 100, unique: true })
  @ApiProperty({ example: 'ADMIN' })
  code: string;

  @Column({ name: 'NAME', type: 'nvarchar2', length: 255 })
  @ApiProperty({ example: 'Administrator' })
  name: string;

  @Column({ name: 'STATUS', type: 'nvarchar2', length: 20 })
  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] })
  status: string;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  @ApiProperty()
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  @ApiProperty()
  updatedon: Date;

  @OneToMany(() => UserRole, (ur) => ur.role)
  userRoles: UserRole[];

  @OneToMany(() => RoleModule, (rm) => rm.role)
  roleModules: RoleModule[];
}
