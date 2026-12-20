import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('AUDITS')
@Index('AUDITS_USER_IX', ['userId', 'userType'])
@Index('AUDITS_AUDITABLE_IX', ['auditableType', 'auditableId'])
export class Audit {
  @PrimaryGeneratedColumn({ type: 'number', name: 'ID' })
  id: number;

  /** Model that acted, e.g. 'User'. Null for system actions. */
  @Column({ name: 'USER_TYPE', type: 'nvarchar2', length: 255, nullable: true })
  userType: string | null;

  @Column({ name: 'USER_ID', type: 'number', nullable: true })
  userId: number | null;

  @Column({ name: 'EVENT', type: 'nvarchar2', length: 255 })
  event: string;

  @Column({ name: 'AUDITABLE_TYPE', type: 'nvarchar2', length: 255 })
  auditableType: string;

  @Column({ name: 'AUDITABLE_ID', type: 'nvarchar2', length: 255 })
  auditableId: string;

  /** JSON text. */
  @Column({ name: 'OLD_VALUES', type: 'clob', nullable: true })
  oldValues: string | null;

  /** JSON text. */
  @Column({ name: 'NEW_VALUES', type: 'clob', nullable: true })
  newValues: string | null;

  @Column({ name: 'URL', type: 'clob', nullable: true })
  url: string | null;

  @Column({ name: 'IP_ADDRESS', type: 'varchar2', length: 45, nullable: true })
  ipAddress: string | null;

  @Column({ name: 'USER_AGENT', type: 'nvarchar2', length: 1023, nullable: true })
  userAgent: string | null;

  @Column({ name: 'TAGS', type: 'nvarchar2', length: 255, nullable: true })
  tags: string | null;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  updatedon: Date;
}
