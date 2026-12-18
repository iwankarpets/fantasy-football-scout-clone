export interface GameweekLite {
  id: number;
  finished: boolean | null;
}

export interface GameweekOpponents {
  gw: number;
  fixtures: { opp: string; home: boolean }[];
}

export interface FixtureLite {
  event: number | null;
  team_h: number;
  team_a: number;
  team_h_difficulty: number | null;
  team_a_difficulty: number | null;
  finished: boolean | null;
  finished_provisional: boolean | null;
}

export interface TeamDifficultyRow {
  team_id: number;
  as_of_gameweek: number;
  horizon: number;
  difficulty: number | null;
  matches_count: number;
  has_double: boolean;
  has_blank: boolean;
  opponents: GameweekOpponents[];
}

export interface TeamDifficultyItemDto {
  team_id: number;
  team_short_name: string;
  as_of_gameweek: number;
  horizon: number;
  difficulty: number | null;
  matches_count: number;
  has_double: boolean;
  has_blank: boolean;
  opponents: GameweekOpponents[];
}

export interface TeamDifficultyCalculationInput {
  teamIds: number[];
  gameweeks: GameweekLite[];
  fixtures: FixtureLite[];
  teamShortNames: ReadonlyMap<number, string>;
}

export interface TeamDifficultyRecalculationSummary {
  rows: number;
  as_of_gameweek: number | null;
}
