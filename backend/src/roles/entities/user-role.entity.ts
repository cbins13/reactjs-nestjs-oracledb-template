import { ApiProperty } from '@nestjs/swagger';
import {
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Role } from './role.entity';

@Entity('USER_ROLE')
export class UserRole {
  @PrimaryColumn({ name: 'USER_ID', type: 'number' })
  @ApiProperty({ example: 1 })
  userId: number;

  @PrimaryColumn({ name: 'ROLE_ID', type: 'number' })
  @ApiProperty({ example: 1 })
  roleId: number;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  updatedon: Date;

  @ManyToOne(() => User, (user) => user.userRoles)
  @JoinColumn({ name: 'USER_ID' })
  user: User;

  @ManyToOne(() => Role, (role) => role.userRoles)
  @JoinColumn({ name: 'ROLE_ID' })
  role: Role;
}
