export interface CompareMetricsDto {
  form_3: number | null;
  form_5: number | null;
  avg_minutes_5: number | null;
  minutes_reliability: number | null;
  points_per_million: number | null;
  xgi_per90_5: number | null;
  ownership_trend: number | null;
  position_rank: number | null;
  score: number | null;
}

export interface CompareFixturesDto {
  difficulty_3: number | null;
  difficulty_5: number | null;
  has_double_3: boolean | null;
  has_blank_3: boolean | null;
}

export interface ComparePlayerDto {
  id: number;
  web_name: string;
  team_short_name: string;
  position: string;
  now_cost: number;
  status: string;
  metrics: CompareMetricsDto | null;
  fixtures: CompareFixturesDto;
}

export interface CompareResponseDto {
  gameweek: number | null;
  mixed_positions: boolean;
  players: ComparePlayerDto[];
}

export interface CompareRow {
  id: number;
  web_name: string;
  team_short_name: string;
  position: string;
  now_cost: number;
  status: string;
  as_of_gameweek: number | null;
  form_3: number | null;
  form_5: number | null;
  avg_minutes_5: number | null;
  minutes_reliability: number | null;
  points_per_million: number | null;
  xgi_per90_5: number | null;
  ownership_trend: number | null;
  position_rank: number | null;
  score: number | null;
  difficulty_3: number | null;
  difficulty_5: number | null;
  has_double_3: boolean | null;
  has_blank_3: boolean | null;
}
