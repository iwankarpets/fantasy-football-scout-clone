export const TOP_METRICS = [
  'score',
  'form_3',
  'form_5',
  'avg_minutes_5',
  'minutes_reliability',
  'points_per_million',
  'xgi_per90_5',
  'ownership_trend',
] as const;
export type TopMetric = (typeof TOP_METRICS)[number];

export const POSITIONS = ['GKP', 'DEF', 'MID', 'FWD'] as const;
export type TopPosition = (typeof POSITIONS)[number];

export interface WatchlistItem {
  player_id: number;
  added_at: string;
}

export interface WatchlistChange {
  changed: boolean;
}

export interface PlayerSearchItem {
  id: number;
  web_name: string;
  first_name: string;
  second_name: string;
  team_id: number;
  team_short_name: string;
  position: string;
  now_cost: number;
  status: string;
}

export interface PlayerTopItem {
  id: number;
  web_name: string;
  team_id: number;
  team_short_name: string;
  position: string;
  now_cost: number;
  status: string;
  chance_next_round: number | null;
  as_of_gameweek: number;
  value: number;
  score: number | null;
  form_5: number | null;
  xgi_per90_5: number | null;
  position_rank: number | null;
}

export interface GameweekOpponents {
  gw: number;
  fixtures: { opp: string; home: boolean }[];
}

export interface PlayerTopResponse {
  gameweek: number | null;
  metric: TopMetric;
  position: TopPosition | null;
  items: PlayerTopItem[];
}

export interface TeamDifficultyItem {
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

export interface CompareMetrics {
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

export interface ComparePlayer {
  id: number;
  web_name: string;
  team_short_name: string;
  position: string;
  now_cost: number;
  status: string;
  metrics: CompareMetrics | null;
  fixtures: {
    difficulty_3: number | null;
    difficulty_5: number | null;
    has_double_3: boolean | null;
    has_blank_3: boolean | null;
  };
}

export interface CompareResponse {
  gameweek: number | null;
  mixed_positions: boolean;
  players: ComparePlayer[];
}

export type ReportPosition = 'GKP' | 'DEF' | 'MID' | 'FWD';

export interface ReportPlayer {
  id: number;
  web_name: string;
  team_short_name: string;
  position: ReportPosition;
  now_cost: number;
  status: string;
  score: number | null;
  form_5: number | null;
  ownership_pct: number | null;
  next_difficulty: number | null;
  next_matches: number;
}

export interface ReportTeamFixture {
  team_id: number;
  team_short_name: string;
  difficulty: number | null;
  has_double: boolean;
  has_blank: boolean;
}

export interface ReportPayload {
  version: 1;
  gameweek: number;
  metrics_gameweek: number | null;
  picks: Record<ReportPosition, ReportPlayer[]>;
  captains: ReportPlayer[];
  differentials: ReportPlayer[];
  avoid: ReportPlayer[];
  fixtures: {
    easiest: ReportTeamFixture[];
    hardest: ReportTeamFixture[];
    doubles: string[];
    blanks: string[];
  };
}

export interface StoredReport {
  id: number | string;
  gameweek_number: number;
  generated_at: string;
  status: string;
  payload: ReportPayload;
}

export interface PlayerInjuryItem {
  id: number;
  web_name: string;
  team_short_name: string;
  status: string;
  chance_next_round: number | null;
  news: string | null;
  ownership_pct: number;
}
