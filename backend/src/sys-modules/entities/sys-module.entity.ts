import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ModuleCategory } from '../../module-categories/entities/module-category.entity';
import { RoleModule } from './role-module.entity';

/**
 * Maps the relational table **MODULE** (ERD: routes/features under a category).
 * Imported elsewhere as the canonical entity; see also `module.entity.ts` re-export.
 */
@Entity('MODULE')
export class SysModule {
  @PrimaryGeneratedColumn({ type: 'number', name: 'ID' })
  @ApiProperty({ example: 1 })
  id: number;

  @Column({ name: 'CODE', type: 'nvarchar2', length: 100, unique: true })
  @ApiProperty({ example: 'USER_MGT' })
  code: string;

  @Column({ name: 'NAME', type: 'nvarchar2', length: 255 })
  @ApiProperty({ example: 'User Management' })
  name: string;

  @Column({ name: 'ROUTE', type: 'nvarchar2', length: 255, nullable: true })
  @ApiPropertyOptional({ example: '/users' })
  route: string;

  @Column({ name: 'STATUS', type: 'nvarchar2', length: 20 })
  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] })
  status: string;

  @Column({ name: 'MODULE_CATEGORY_ID', type: 'number' })
  @ApiProperty({ example: 1, description: 'FK to MODULE_CATEGORY.ID' })
  moduleCategoryId: number;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  @ApiProperty()
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  @ApiProperty()
  updatedon: Date;

  @ManyToOne(() => ModuleCategory, (cat) => cat.modules)
  @JoinColumn({ name: 'MODULE_CATEGORY_ID' })
  moduleCategory: ModuleCategory;

  @OneToMany(() => RoleModule, (rm) => rm.sysModule)
  roleModules: RoleModule[];
}
