// dto/team-difficulty.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { GameweekOpponents, TeamDifficultyRow } from '../team-difficulty.interfaces';

export class TeamDifficultyDto implements TeamDifficultyRow {
  @ApiProperty() team_id!: number;

  @ApiProperty({ description: 'First unfinished gameweek, where the window starts' })
  as_of_gameweek!: number;

  @ApiProperty({ description: 'Window size in gameweeks', example: 3 })
  horizon!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Average FPL difficulty (1 easy, 5 hard); null if no rated fixtures',
  })
  difficulty!: number | null;

  @ApiProperty() matches_count!: number;

  @ApiProperty({ description: 'At least one gameweek in the window has 2+ matches' })
  has_double!: boolean;

  @ApiProperty({ description: 'At least one gameweek in the window has no matches' })
  has_blank!: boolean;

  @ApiProperty({
    description: 'Opponents per gameweek: empty fixtures array = BGW, two items = DGW',
    example: [{ gw: 16, fixtures: [{ opp: 'BOU', home: false }] }],
  })
  opponents!: GameweekOpponents[];
}
