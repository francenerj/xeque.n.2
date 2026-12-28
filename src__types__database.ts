import type { ClassificationCounts, RankTier } from "./chess";

export type PaymentProvider = "mock" | "mercadopago" | "asaas";
export type PaymentStatus = "pending" | "paid" | "expired" | "failed";

export interface UserProfile {
  id: string;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  is_pro: boolean;
  pro_activated_at: string | null;
  payment_provider: PaymentProvider | null;
  payment_reference: string | null;
  coins: number;
  xp: number;
  rank_tier: RankTier;
  streak_days: number;
  last_active_date: string;
  lichess_username: string | null;
  chesscom_username: string | null;
  selected_board_theme: string;
  selected_sound_pack: string;
  selected_frame: string;
  created_at: string;
  updated_at: string;
}

export interface SavedGame {
  id: string;
  user_id: string;
  source: "manual" | "lichess" | "chesscom" | "bot" | "party";
  external_game_id: string | null;
  white_player: string;
  black_player: string;
  result: string;
  opening_name: string | null;
  eco: string | null;
  time_control: string | null;
  pgn: string;
  white_accuracy: number | null;
  black_accuracy: number | null;
  summary_counts: {
    white?: Partial<ClassificationCounts>;
    black?: Partial<ClassificationCounts>;
  };
  turning_point_ply: number | null;
  played_at: string | null;
  created_at: string;
}

export interface PixChargeResponse {
  chargeId: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  amountCents: number;
  brCode: string;
  qrCodeDataUrl: string;
  expiresAt: string;
  mockEnabled: boolean;
}
