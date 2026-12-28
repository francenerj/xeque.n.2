import type { PendingAnalysisPayload, PersonalPuzzle } from "@/types/integrations";

const PENDING_KEY = "xeque2_pending_analysis_v1";

export function setPendingAnalysis(payload: PendingAnalysisPayload): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function consumePendingAnalysis(): PendingAnalysisPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_KEY);
    return JSON.parse(raw) as PendingAnalysisPayload;
  } catch {
    return null;
  }
}

/** Exemplos iniciais reais para o usuário testar a Fábrica de Puzzles imediatamente */
export const STARTER_PERSONAL_PUZZLES: Array<
  Omit<PersonalPuzzle, "id" | "user_id" | "saved_game_id" | "created_at" | "next_review_at">
> = [
  {
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    blunder_move: "d3",
    best_move_uci: "h5f7",
    best_move_san: "Qxf7#",
    eval_before_cp: 9950,
    eval_after_cp: 0,
    player_color: "w",
    theme: "mate_em_1",
    solved_count: 0,
    attempts_count: 0,
  },
  {
    fen: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
    blunder_move: "d5",
    best_move_uci: "d8h4",
    best_move_san: "Qh4#",
    eval_before_cp: -9950,
    eval_after_cp: 0,
    player_color: "b",
    theme: "mate_em_1",
    solved_count: 0,
    attempts_count: 0,
  },
  {
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    blunder_move: "h3",
    best_move_uci: "f3g5",
    best_move_san: "Ng5",
    eval_before_cp: 40,
    eval_after_cp: -10,
    player_color: "w",
    theme: "ataque_f7",
    solved_count: 0,
    attempts_count: 0,
  },
];
