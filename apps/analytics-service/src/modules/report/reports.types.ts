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
  generated_at: Date;
  status: string;
  payload: ReportPayload;
}
