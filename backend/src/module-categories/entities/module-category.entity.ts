import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { SysModule } from '../../sys-modules/entities/sys-module.entity';

@Entity('MODULE_CATEGORY')
export class ModuleCategory {
  @PrimaryGeneratedColumn({ type: 'number', name: 'ID' })
  @ApiProperty({ example: 1 })
  id: number;

  @Column({ name: 'CODE', type: 'nvarchar2', length: 100, unique: true })
  @ApiProperty({ example: 'ADMIN' })
  code: string;

  @Column({ name: 'NAME', type: 'nvarchar2', length: 255 })
  @ApiProperty({ example: 'Administration' })
  name: string;

  @Column({ name: 'SORT_ORDER', type: 'number' })
  @ApiProperty({ example: 1, description: 'Display sort order (ascending)' })
  sortOrder: number;

  @Column({ name: 'STATUS', type: 'nvarchar2', length: 20 })
  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] })
  status: string;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  @ApiProperty()
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  @ApiProperty()
  updatedon: Date;

  @OneToMany(() => SysModule, (m) => m.moduleCategory)
  modules: SysModule[];
}
