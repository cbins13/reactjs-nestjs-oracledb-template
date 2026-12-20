import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('SETTINGS')
export class Setting {
  @PrimaryColumn({ name: 'KEY', type: 'nvarchar2', length: 255 })
  key: string;

  /** Oracle stores an empty string as NULL, so a blank value reads back as null. */
  @Column({ name: 'VALUE', type: 'clob', nullable: true })
  value: string | null;
}
