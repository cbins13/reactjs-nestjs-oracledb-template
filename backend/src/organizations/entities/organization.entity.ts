import { ApiProperty } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity('ORGANIZATIONS')
export class Organization {
  @PrimaryColumn({ name: 'ID', type: 'char', length: 26 })
  @ApiProperty({ example: '01J8Z6Q4M2X7R5T9V1B3N5C7D9', description: '26-character ULID' })
  id: string;

  @Column({ name: 'NAME', type: 'nvarchar2', length: 255 })
  @ApiProperty({ example: 'Acme Inc.' })
  name: string;

  @Column({ name: 'SLUG', type: 'nvarchar2', length: 255, unique: true })
  @ApiProperty({ example: 'acme' })
  slug: string;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  updatedon: Date;
}
