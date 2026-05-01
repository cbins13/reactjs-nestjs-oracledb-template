import { ApiProperty } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserRole } from '../../roles/entities/user-role.entity';

@Entity('USERS')
export class User {
  @PrimaryGeneratedColumn({ type: 'number', name: 'ID' })
  @ApiProperty({ example: 1, description: 'Auto-generated primary key' })
  id: number;

  @Column({ name: 'USERNAME', type: 'nvarchar2', length: 255, unique: true })
  @ApiProperty({ example: 'john.doe' })
  username: string;

  @Column({ name: 'PASSWORD', type: 'nvarchar2', length: 255 })
  @Exclude({ toPlainOnly: true })
  @ApiProperty({ example: '$2b$10$...', description: 'Bcrypt-hashed password' })
  password: string;

  @Column({ name: 'DISPLAYNAME', type: 'nvarchar2', length: 255 })
  @ApiProperty({ example: 'John Doe' })
  displayname: string;

  @Column({ name: 'USERSTATUS', type: 'nvarchar2', length: 20 })
  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] })
  userstatus: string;

  @Column({ name: 'ARCHIVED', type: 'number', default: 0 })
  @ApiProperty({ example: 0, description: '0 = active, 1 = archived' })
  archived: number;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  @ApiProperty({ description: 'Record creation timestamp' })
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  @ApiProperty({ description: 'Record last-updated timestamp' })
  updatedon: Date;

  @OneToMany(() => UserRole, (userRole) => userRole.user)
  userRoles: UserRole[];
}
