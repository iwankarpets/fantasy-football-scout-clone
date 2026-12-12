import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { mapPlayerSnapshot, PlayerSnapshotSource } from './player-snapshots.mapper';
import { PlayerSnapshotsRepository } from './player-snapshots.repository';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

interface DayBounds {
  start: Date;
  end: Date;
}

export function utcDayBounds(day: Date): DayBounds {
  const start = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
  const end = new Date(start.getTime() + MS_PER_DAY);
  return { start, end };
}

@Injectable()
export class PlayerSnapshotsService {
  constructor(private readonly snapshotsRepository: PlayerSnapshotsRepository) {}

  hasForDay(day: Date): Promise<boolean> {
    const { start, end } = utcDayBounds(day);
    return this.snapshotsRepository.existsForDay(start, end);
  }

  deleteForDay(day: Date, manager?: EntityManager): Promise<void> {
    const { start, end } = utcDayBounds(day);
    return this.snapshotsRepository.deleteForDay(start, end, manager);
  }

  createFromPlayers(
    players: PlayerSnapshotSource[],
    capturedAt: Date,
    manager?: EntityManager,
  ): Promise<number> {
    const rows = players.map((player) => mapPlayerSnapshot(player, capturedAt));
    return this.snapshotsRepository.insertMany(rows, manager);
  }
}
