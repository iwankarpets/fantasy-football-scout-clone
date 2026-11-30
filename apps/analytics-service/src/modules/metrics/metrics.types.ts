export interface PlayerSource {
  id: number;
  position: string;
  now_cost: number;
  total_points: number;
}

export interface PlayerMetricsRow {
  player_id: number;
  as_of_gameweek: number;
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

export interface RecalculateResult {
  as_of_gameweek: number | null;
  players: number;
  scored: number;
  duration_ms: number;
}
