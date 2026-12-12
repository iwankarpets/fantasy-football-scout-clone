import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type PlayerChangeType = 'price' | 'status' | 'news';

@Entity('player_changes')
export class PlayerChange {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'BY DEFAULT' }) id!: number;
  @Column({ type: 'int' }) player_id!: number;
  @Column({ type: 'varchar', length: 10 }) type!: PlayerChangeType;
  @Column({ type: 'text', nullable: true }) old_value!: string | null;
  @Column({ type: 'text', nullable: true }) new_value!: string | null;
  @Column({ type: 'timestamptz', default: () => 'now()' }) detected_at!: Date;
}
