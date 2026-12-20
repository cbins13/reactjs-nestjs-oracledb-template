import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

@Entity('PERMISSIONS')
@Unique(['name', 'guardName'])
export class Permission {
  @PrimaryGeneratedColumn({ type: 'number', name: 'ID' })
  id: number;

  @Column({ name: 'NAME', type: 'nvarchar2', length: 255 })
  name: string;

  @Column({ name: 'GUARD_NAME', type: 'nvarchar2', length: 255 })
  guardName: string;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  updatedon: Date;
}
