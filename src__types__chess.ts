export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export interface EngineScore {
  /** Centipawns sempre do ponto de vista das Brancas (+ vantagem Brancas, - Pretas) */
  cp: number;
  /** Mate em N (positivo = Brancas dão mate; negativo = Pretas dão mate) */
  mate: number | null;
  /** Profundidade alcançada */
  depth: number;
  /** Melhor lance em UCI (ex.: e2e4, e7e8q) */
  bestMoveUci: string | null;
  /** Principal Variation em UCI */
  pv: string[];
}

export interface AnalyzedMove {
  /** Meio-lance 1-indexed (1 = primeiro lance das Brancas) */
  ply: number;
  /** Número do lance no PGN (1, 2, 3...) */
  moveNumber: number;
  color: "w" | "b";
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: EngineScore;
  evalAfter: EngineScore;
  /** Melhor lance sugerido pela engine na posição anterior (UCI) */
  bestMoveUci: string | null;
  /** Melhor lance sugerido pela engine convertido para SAN */
  bestMoveSan: string | null;
  /** Perda em pontos de vitória (0 a 100) do lado que moveu */
  winPercentLoss: number;
  /** Queda de centipawns aproximada (sempre >= 0) do lado que moveu */
  cpLoss: number;
  classification: MoveClassification;
  /** Indica se é o maior ponto de virada da partida */
  isTurningPoint: boolean;
}

export type ClassificationCounts = Record<MoveClassification, number>;

export interface GameReviewResult {
  headers: Record<string, string>;
  moves: AnalyzedMove[];
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteCounts: ClassificationCounts;
  blackCounts: ClassificationCounts;
  turningPointPly: number | null;
  depthUsed: number;
}

export type BoardThemeId = "emerald" | "wood" | "slate" | "neon";

export interface BoardThemeConfig {
  id: BoardThemeId;
  name: string;
  lightSquare: string;
  darkSquare: string;
  highlightFrom: string;
  highlightTo: string;
  accentArrow: string;
}

export type RankTier =
  | "madeira"
  | "bronze"
  | "prata"
  | "ouro"
  | "platina"
  | "diamante"
  | "grao_mestre";

export interface ParsedPgn {
  headers: Record<string, string>;
  initialFen: string;
  positions: {
    ply: number;
    moveNumber: number;
    color: "w" | "b";
    san: string;
    uci: string;
    from: string;
    to: string;
    fenBefore: string;
    fenAfter: string;
  }[];
  error: string | null;
}

export interface BoardArrow {
  startSquare: string;
  endSquare: string;
  color: string;
}
