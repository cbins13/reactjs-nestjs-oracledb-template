import { ApiProperty } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('EMPLOYEES')
export class Employee {
  @PrimaryGeneratedColumn({ type: 'number', name: 'ID' })
  @ApiProperty({ example: 1 })
  id: number;

  @Column({ name: 'ORGANIZATION_ID', type: 'char', length: 26 })
  @ApiProperty({ description: 'Owning organization' })
  organizationId: string;

  @Column({ name: 'EMPLOYEE_NO', type: 'nvarchar2', length: 50 })
  @ApiProperty({ example: 'E-0001' })
  employeeNo: string;

  @Column({ name: 'NAME', type: 'nvarchar2', length: 255 })
  @ApiProperty({ example: 'Maria Santos' })
  name: string;

  @Column({ name: 'DEPARTMENT', type: 'nvarchar2', length: 255, nullable: true })
  @ApiProperty({ example: 'Finance', nullable: true })
  department: string | null;

  @Column({ name: 'STATUS', type: 'nvarchar2', length: 20 })
  @ApiProperty({ enum: ['ACTIVE', 'INACTIVE'] })
  status: string;

  /** A calendar date as text (YYYY-MM-DD), so time zones cannot shift it. */
  @Column({ name: 'HIRED_ON', type: 'date' })
  @ApiProperty({ example: '2026-01-05' })
  hiredOn: string;

  @CreateDateColumn({ name: 'CREATEDON', type: 'timestamp with local time zone' })
  @ApiProperty()
  createdon: Date;

  @UpdateDateColumn({ name: 'UPDATEDON', type: 'timestamp with local time zone' })
  @ApiProperty()
  updatedon: Date;
}
