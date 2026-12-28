export type ChessPlatform = "lichess" | "chesscom";
export type GameOutcome = "win" | "loss" | "draw";
export type GameSpeed = "bullet" | "blitz" | "rapid" | "classical" | "daily" | "other";

export interface NormalizedExternalGame {
  id: string;
  source: ChessPlatform;
  externalGameId: string;
  url: string | null;
  playedAt: string; // ISO string
  whitePlayer: string;
  blackPlayer: string;
  whiteRating: number | null;
  blackRating: number | null;
  userColor: "w" | "b";
  outcome: GameOutcome;
  result: string; // "1-0" | "0-1" | "1/2-1/2" | "*"
  termination: string | null;
  speed: GameSpeed;
  timeControl: string;
  openingName: string;
  eco: string | null;
  pgn: string;
  moveCount: number;
  platformAccuracy: number | null;
}

export interface PlatformFetchResult {
  platform: ChessPlatform;
  username: string;
  games: NormalizedExternalGame[];
  error: string | null;
  cached: boolean;
}

export interface PersonalPuzzle {
  id: string;
  user_id: string;
  saved_game_id: string | null;
  fen: string;
  blunder_move: string;
  best_move_uci: string;
  best_move_san: string | null;
  eval_before_cp: number | null;
  eval_after_cp: number | null;
  player_color: "w" | "b";
  theme: string;
  solved_count: number;
  attempts_count: number;
  next_review_at: string;
  created_at: string;
}

export interface OpeningStat {
  name: string;
  eco: string | null;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  choicePercent: number;
  colorSplit: { white: number; black: number };
}

export interface BucketStat {
  key: string;
  label: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
}

export interface CrossPlatformRadar {
  totalGames: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  byPlatform: BucketStat[];
  byColor: BucketStat[];
  bySpeed: BucketStat[];
  byPeriod: BucketStat[];
  byHour: Array<{ hour: number; games: number; wins: number; winRate: number }>;
  bestPeriod: BucketStat | null;
  worstPeriod: BucketStat | null;
  topOpenings: OpeningStat[];
  whiteOpenings: OpeningStat[];
  blackOpenings: OpeningStat[];
}

export interface OpponentScoutReport {
  username: string;
  totalGames: number;
  overallWinRate: number;
  wins: number;
  draws: number;
  losses: number;
  favoriteSpeed: BucketStat | null;
  whiteTopOpenings: OpeningStat[];
  blackTopOpenings: OpeningStat[];
  weakOpenings: OpeningStat[];
  quickLossCount: number;
  quickLossRate: number;
  timeoutLossCount: number;
  resignLossCount: number;
  insights: string[];
}

export interface PendingAnalysisPayload {
  pgn: string;
  source: "manual" | "lichess" | "chesscom";
  externalGameId: string | null;
  userColor: "w" | "b" | "both";
  title?: string;
}
