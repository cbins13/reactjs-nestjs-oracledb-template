import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('REFRESH_TOKEN')
export class RefreshToken {
  @PrimaryGeneratedColumn({ type: 'number', name: 'ID' })
  id: number;

  @Column({ name: 'USER_ID', type: 'number' })
  userId: number;

  /** SHA-256 hex (64 chars) of the opaque refresh token; the raw token is never stored. */
  @Column({ name: 'TOKEN_HASH', type: 'varchar2', length: 64, unique: true })
  tokenHash: string;

  @Column({ name: 'EXPIRES_AT', type: 'timestamp with local time zone' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  createdon: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'USER_ID' })
  user: User;
}
