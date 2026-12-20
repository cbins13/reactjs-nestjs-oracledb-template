import { randomUUID } from 'crypto';
import { ApiProperty } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DEFAULT_ORGANIZATION_ID } from '../../organizations/organization.constants';
import { Organization } from '../../organizations/entities/organization.entity';

@Entity('USERS')
export class User {
  @PrimaryGeneratedColumn({ type: 'number', name: 'ID' })
  @ApiProperty({ example: 1, description: 'Auto-generated primary key' })
  id: number;

  @Column({ name: 'USERNAME', type: 'nvarchar2', length: 255, unique: true })
  @ApiProperty({ example: 'john.doe' })
  username: string;

  @Column({ name: 'EMAIL', type: 'nvarchar2', length: 255, unique: true, nullable: true })
  @ApiProperty({ example: 'john.doe@example.com', nullable: true, description: 'Not used for login yet' })
  email: string | null;

  @Column({ name: 'PUBLIC_ID', type: 'varchar2', length: 36, unique: true, nullable: true })
  @ApiProperty({ description: 'UUID safe to expose in URLs' })
  publicId: string | null;

  @Column({ name: 'ORGANIZATION_ID', type: 'char', length: 26 })
  @ApiProperty({ description: 'Owning organization' })
  organizationId: string;

  @ManyToOne(() => Organization)
  @JoinColumn({ name: 'ORGANIZATION_ID' })
  organization: Organization;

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

  @Column({ name: 'AVATAR', type: 'nvarchar2', length: 255, nullable: true })
  @ApiProperty({ nullable: true, description: 'Avatar path or URL' })
  avatar: string | null;

  @Column({ name: 'PREFERENCES', type: 'clob', nullable: true })
  @ApiProperty({ nullable: true, description: 'JSON text of user preferences' })
  preferences: string | null;

  @Column({ name: 'INVITED_AT', type: 'timestamp with local time zone', nullable: true })
  @ApiProperty({ nullable: true })
  invitedAt: Date | null;

  @Column({ name: 'INVITATION_ACCEPTED_AT', type: 'timestamp with local time zone', nullable: true })
  @ApiProperty({ nullable: true })
  invitationAcceptedAt: Date | null;

  @Column({ name: 'INVITED_BY_ID', type: 'number', nullable: true })
  @ApiProperty({ nullable: true })
  invitedById: number | null;

  @Column({ name: 'SSO_PROVIDER', type: 'nvarchar2', length: 255, nullable: true })
  @ApiProperty({ nullable: true })
  ssoProvider: string | null;

  @Column({ name: 'SSO_ID', type: 'nvarchar2', length: 255, nullable: true })
  @ApiProperty({ nullable: true })
  ssoId: string | null;

  @Column({ name: 'TWO_FACTOR_CONFIRMED_AT', type: 'timestamp with local time zone', nullable: true })
  @ApiProperty({ nullable: true, description: 'Set once two-factor setup is confirmed' })
  twoFactorConfirmedAt: Date | null;

  // Secrets: never selected by default and never serialized.
  @Column({ name: 'REMEMBER_TOKEN', type: 'varchar2', length: 100, nullable: true, select: false })
  @Exclude()
  rememberToken: string | null;

  @Column({ name: 'INVITATION_TOKEN', type: 'varchar2', length: 36, nullable: true, select: false })
  @Exclude()
  invitationToken: string | null;

  @Column({ name: 'TWO_FACTOR_SECRET', type: 'clob', nullable: true, select: false })
  @Exclude()
  twoFactorSecret: string | null;

  @Column({ name: 'TWO_FACTOR_RECOVERY_CODES', type: 'clob', nullable: true, select: false })
  @Exclude()
  twoFactorRecoveryCodes: string | null;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  @ApiProperty({ description: 'Record creation timestamp' })
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  @ApiProperty({ description: 'Record last-updated timestamp' })
  updatedon: Date;

  @BeforeInsert()
  assignDefaults(): void {
    this.publicId ??= randomUUID();
    this.organizationId ??= DEFAULT_ORGANIZATION_ID;
  }
}
