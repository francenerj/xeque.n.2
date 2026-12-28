import { Chess, type Square } from "chess.js";
import type {
  AnalyzedMove,
  ClassificationCounts,
  EngineScore,
  GameReviewResult,
  MoveClassification,
} from "@/types/chess";

export interface ClassificationMeta {
  key: MoveClassification;
  symbol: string;
  label: string;
  shortLabel: string;
  description: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotColor: string;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta> = {
  brilliant: {
    key: "brilliant",
    symbol: "!!",
    label: "Brilhante",
    shortLabel: "Brilhante",
    description: "Sacrifício ou golpe tático profundo que mantém ou amplia a vantagem.",
    bgClass: "bg-cyan-500/20",
    textClass: "text-cyan-300",
    borderClass: "border-cyan-400/50",
    dotColor: "#22d3ee",
  },
  great: {
    key: "great",
    symbol: "!",
    label: "Ótimo",
    shortLabel: "Ótimo",
    description: "Lance preciso e decisivo que encontra a melhor continuação.",
    bgClass: "bg-blue-500/20",
    textClass: "text-blue-300",
    borderClass: "border-blue-400/50",
    dotColor: "#3b82f6",
  },
  best: {
    key: "best",
    symbol: "★",
    label: "Melhor",
    shortLabel: "Melhor",
    description: "A principal escolha da engine Stockfish nesta posição.",
    bgClass: "bg-emerald-500/20",
    textClass: "text-emerald-300",
    borderClass: "border-emerald-400/50",
    dotColor: "#10b981",
  },
  good: {
    key: "good",
    symbol: "✓",
    label: "Bom",
    shortLabel: "Bom",
    description: "Lance sólido que mantém a posição equilibrada ou favorável.",
    bgClass: "bg-green-500/15",
    textClass: "text-green-300",
    borderClass: "border-green-500/40",
    dotColor: "#22c55e",
  },
  inaccuracy: {
    key: "inaccuracy",
    symbol: "?!",
    label: "Imprecisão",
    shortLabel: "Imprecisão",
    description: "Pequena perda posicional ou tática; havia uma opção mais forte.",
    bgClass: "bg-amber-500/20",
    textClass: "text-amber-300",
    borderClass: "border-amber-400/50",
    dotColor: "#facc15",
  },
  mistake: {
    key: "mistake",
    symbol: "?",
    label: "Erro",
    shortLabel: "Erro",
    description: "Queda relevante de avaliação que entrega contra-jogo ao adversário.",
    bgClass: "bg-orange-500/20",
    textClass: "text-orange-300",
    borderClass: "border-orange-400/50",
    dotColor: "#f97316",
  },
  blunder: {
    key: "blunder",
    symbol: "??",
    label: "Capivarada",
    shortLabel: "Capivarada",
    description: "Erro grave que perde material decisivo ou permite mate.",
    bgClass: "bg-red-500/20",
    textClass: "text-red-300",
    borderClass: "border-red-400/50",
    dotColor: "#ef4444",
  },
};

export function createEmptyCounts(): ClassificationCounts {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

/** Converte EngineScore (sempre na perspectiva das Brancas) para centipawns numéricos */
export function scoreToEffectiveCp(score: EngineScore): number {
  if (score.mate !== null) {
    if (score.mate === 0) {
      if (score.cp > 0) return 10000;
      if (score.cp < 0) return -10000;
      return 0;
    }
    return score.mate > 0
      ? Math.max(900, 10000 - score.mate * 50)
      : Math.min(-900, -10000 - score.mate * 50);
  }
  return Math.max(-1200, Math.min(1200, score.cp));
}

/** Fórmula sigmoide publicada pelo Lichess: % de chance de vitória das Brancas (0..100) */
export function cpToWhiteWinPercent(cp: number): number {
  const clamped = Math.max(-2000, Math.min(2000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

/** Probabilidade de vitória do ponto de vista de uma cor */
export function scoreToWinPercentForColor(score: EngineScore, color: "w" | "b"): number {
  const whitePct = cpToWhiteWinPercent(scoreToEffectiveCp(score));
  return color === "w" ? whitePct : 100 - whitePct;
}

/** Formatação curta para barra de avaliação (ex: "+1.4", "-0.8", "M3", "1-0") */
export function formatEvalLabel(score: EngineScore): string {
  if (score.mate !== null) {
    if (score.mate === 0) {
      if (score.cp > 0) return "1-0";
      if (score.cp < 0) return "0-1";
      return "½-½";
    }
    const prefix = score.mate > 0 ? "+" : "-";
    return `${prefix}M${Math.abs(score.mate)}`;
  }
  const pawns = score.cp / 100;
  if (Math.abs(pawns) < 0.05) return "0.0";
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

/** Porcentagem visual da parte Branca na barra de avaliação (4..96 para sempre mostrar contraste) */
export function evalToWhiteBarPercent(score: EngineScore): number {
  const raw = cpToWhiteWinPercent(scoreToEffectiveCp(score));
  return Math.max(4, Math.min(96, raw));
}

/** Converte lance UCI (ex.: e2e4, g7g8q) para SAN legível dada a FEN antes do lance */
export function uciToSan(fen: string, uci: string | null | undefined): string | null {
  if (!uci || uci.length < 4) return null;
  try {
    const chess = new Chess(fen);
    const from = uci.slice(0, 2) as Square;
    const to = uci.slice(2, 4) as Square;
    const promotion = uci.length >= 5 ? uci[4].toLowerCase() : undefined;
    const move = chess.move({ from, to, promotion });
    return move ? move.san : null;
  } catch {
    return null;
  }
}

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function getMaterialForColor(chess: Chess, color: "w" | "b"): number {
  let total = 0;
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece && piece.color === color) {
        total += PIECE_VALUES[piece.type] ?? 0;
      }
    }
  }
  return total;
}

/**
 * Heurística client-side para detectar sacrifício / lance brilhante (!!):
 * - Deve manter perda baixíssima de probabilidade de vitória
 * - Não deve ser apenas um lance trivial quando já está +90% ganho
 * - Deve deixar uma peça de valor >= cavalo/bispo capturável por peça menor/desprotegida
 *   ou realizar captura de troca positiva de ataque.
 */
function isSacrificialBrilliant(
  fenBefore: string,
  fenAfter: string,
  color: "w" | "b",
  toSquare: string,
  winBefore: number,
  winAfter: number
): boolean {
  if (winBefore > 88 || winAfter < 52) return false;
  try {
    const before = new Chess(fenBefore);
    const after = new Chess(fenAfter);
    const opp: "w" | "b" = color === "w" ? "b" : "w";

    const movedPiece = after.get(toSquare as Square);
    if (!movedPiece || movedPiece.type === "p" || movedPiece.type === "k") {
      return false;
    }

    const materialDiffBefore = getMaterialForColor(before, color) - getMaterialForColor(before, opp);
    const materialDiffAfter = getMaterialForColor(after, color) - getMaterialForColor(after, opp);

    const attacked = after.isAttacked(toSquare as Square, opp);
    const defended = after.isAttacked(toSquare as Square, color);
    const sacrificedPiece = attacked && !defended && PIECE_VALUES[movedPiece.type] >= 3;
    const droppedMaterialVoluntarily =
      materialDiffAfter < materialDiffBefore && PIECE_VALUES[movedPiece.type] >= 3;

    // Também considera "brilhante" entregar dama/torre mesmo defendida se um peão/peça menor ataca
    if (sacrificedPiece || droppedMaterialVoluntarily) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function classifyMove(params: {
  fenBefore: string;
  fenAfter: string;
  color: "w" | "b";
  playedUci: string;
  toSquare: string;
  evalBefore: EngineScore;
  evalAfter: EngineScore;
  isMateDelivered?: boolean;
}): {
  classification: MoveClassification;
  winPercentLoss: number;
  cpLoss: number;
} {
  const { fenBefore, fenAfter, color, playedUci, toSquare, evalBefore, evalAfter, isMateDelivered } =
    params;

  if (isMateDelivered) {
    return { classification: "best", winPercentLoss: 0, cpLoss: 0 };
  }

  const winBefore = scoreToWinPercentForColor(evalBefore, color);
  const winAfter = scoreToWinPercentForColor(evalAfter, color);
  const winPercentLoss = Math.max(0, winBefore - winAfter);

  const cpBeforeSide = color === "w" ? scoreToEffectiveCp(evalBefore) : -scoreToEffectiveCp(evalBefore);
  const cpAfterSide = color === "w" ? scoreToEffectiveCp(evalAfter) : -scoreToEffectiveCp(evalAfter);
  const cpLoss = Math.max(0, cpBeforeSide - cpAfterSide);

  const isExactBest =
    evalBefore.bestMoveUci !== null &&
    playedUci.toLowerCase() === evalBefore.bestMoveUci.toLowerCase();

  // Detecção de Capivarada (??)
  if (
    winPercentLoss >= 20 ||
    (evalBefore.mate === null && evalAfter.mate !== null && (color === "w" ? evalAfter.mate < 0 : evalAfter.mate > 0))
  ) {
    return { classification: "blunder", winPercentLoss, cpLoss };
  }

  // Erro (?)
  if (winPercentLoss >= 10) {
    return { classification: "mistake", winPercentLoss, cpLoss };
  }

  // Imprecisão (?!)
  if (winPercentLoss >= 5) {
    return { classification: "inaccuracy", winPercentLoss, cpLoss };
  }

  // Brilhante (!!)
  if (
    winPercentLoss <= 2.5 &&
    (isExactBest || winPercentLoss <= 1.2) &&
    isSacrificialBrilliant(fenBefore, fenAfter, color, toSquare, winBefore, winAfter)
  ) {
    return { classification: "brilliant", winPercentLoss, cpLoss };
  }

  // Ótimo (!) — melhor lance em posição tensa/virada ou ganho relevante de chance
  if (
    (isExactBest || winPercentLoss <= 1.0) &&
    winBefore >= 20 &&
    winBefore <= 78 &&
    winAfter - winBefore >= 2.5
  ) {
    return { classification: "great", winPercentLoss, cpLoss };
  }

  // Melhor lance (engine) ou quase exato
  if (isExactBest || winPercentLoss <= 1.8) {
    return { classification: "best", winPercentLoss, cpLoss };
  }

  return { classification: "good", winPercentLoss, cpLoss };
}

/** Precisão aproximada baseada na fórmula publicada pelo Lichess */
export function computeAccuracy(moves: AnalyzedMove[], color: "w" | "b"): number {
  const sideMoves = moves.filter((m) => m.color === color);
  if (sideMoves.length === 0) return 100;

  const moveAccuracies = sideMoves.map((m) => {
    const raw = 103.1668 * Math.exp(-0.04354 * m.winPercentLoss) - 3.1669;
    return Math.max(0, Math.min(100, raw));
  });

  const avg = moveAccuracies.reduce((acc, v) => acc + v, 0) / moveAccuracies.length;
  return Number(avg.toFixed(1));
}

export function finalizeGameReview(
  headers: Record<string, string>,
  rawMoves: Omit<AnalyzedMove, "isTurningPoint">[],
  depthUsed: number
): GameReviewResult {
  const whiteCounts = createEmptyCounts();
  const blackCounts = createEmptyCounts();

  let turningPointPly: number | null = null;
  let largestSwing = 0;

  for (const m of rawMoves) {
    if (m.color === "w") whiteCounts[m.classification]++;
    else blackCounts[m.classification]++;

    // Ponto de virada: maior variação absoluta de probabilidade de vitória (mínimo 8 p.p.)
    const beforeW = cpToWhiteWinPercent(scoreToEffectiveCp(m.evalBefore));
    const afterW = cpToWhiteWinPercent(scoreToEffectiveCp(m.evalAfter));
    const swing = Math.abs(afterW - beforeW);
    if (swing > largestSwing && swing >= 8) {
      largestSwing = swing;
      turningPointPly = m.ply;
    }
  }

  const moves: AnalyzedMove[] = rawMoves.map((m) => ({
    ...m,
    isTurningPoint: turningPointPly !== null && m.ply === turningPointPly,
  }));

  return {
    headers,
    moves,
    whiteAccuracy: computeAccuracy(moves, "w"),
    blackAccuracy: computeAccuracy(moves, "b"),
    whiteCounts,
    blackCounts,
    turningPointPly,
    depthUsed,
  };
}
