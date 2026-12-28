"use client";

import { useMemo, useState } from "react";
import { Chess, type PieceSymbol, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import { getBoardTheme } from "@/lib/utils";
import type { BoardArrow, BoardThemeId } from "@/types/chess";

interface XequeBoardProps {
  fen: string;
  orientation?: "white" | "black";
  themeId?: BoardThemeId | string;
  interactive?: boolean;
  onMove?: (from: string, to: string, promotion?: PieceSymbol) => boolean;
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  highlightSquares?: Record<string, React.CSSProperties>;
  allowDrawingArrows?: boolean;
  className?: string;
}

const PROMOTION_PIECES: Array<{ symbol: PieceSymbol; label: string; glyph: string }> = [
  { symbol: "q", label: "Dama", glyph: "♕" },
  { symbol: "r", label: "Torre", glyph: "♖" },
  { symbol: "b", label: "Bispo", glyph: "♗" },
  { symbol: "n", label: "Cavalo", glyph: "♘" },
];

export function XequeBoard({
  fen,
  orientation = "white",
  themeId = "emerald",
  interactive = true,
  onMove,
  lastMove = null,
  arrows = [],
  highlightSquares,
  allowDrawingArrows = true,
  className,
}: XequeBoardProps) {
  const theme = getBoardTheme(themeId);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalTargets = useMemo(() => {
    if (!interactive || !selectedSquare) return new Set<string>();
    try {
      const moves = chess.moves({ square: selectedSquare, verbose: true });
      return new Set(moves.map((m) => m.to));
    } catch {
      return new Set<string>();
    }
  }, [chess, interactive, selectedSquare]);

  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (lastMove) {
      styles[lastMove.from] = { backgroundColor: theme.highlightFrom };
      styles[lastMove.to] = { backgroundColor: theme.highlightTo };
    }

    if (chess.inCheck()) {
      const board = chess.board();
      for (const row of board) {
        for (const piece of row) {
          if (piece && piece.type === "k" && piece.color === chess.turn()) {
            styles[piece.square] = {
              background:
                "radial-gradient(circle, rgba(239,68,68,0.85) 0%, rgba(239,68,68,0.35) 65%, transparent 78%)",
            };
          }
        }
      }
    }

    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: "rgba(250, 204, 21, 0.5)",
        boxShadow: "inset 0 0 0 2px rgba(250, 204, 21, 0.9)",
      };
    }

    for (const target of legalTargets) {
      const hasPiece = Boolean(chess.get(target as Square));
      styles[target] = {
        ...styles[target],
        backgroundImage: hasPiece
          ? "radial-gradient(circle, transparent 58%, rgba(16, 185, 129, 0.72) 60%, rgba(16, 185, 129, 0.72) 72%, transparent 74%)"
          : "radial-gradient(circle, rgba(16, 185, 129, 0.65) 18%, transparent 21%)",
      };
    }

    if (highlightSquares) {
      Object.assign(styles, highlightSquares);
    }

    return styles;
  }, [chess, lastMove, legalTargets, selectedSquare, theme, highlightSquares]);

  const tryAttemptMove = (from: Square, to: Square, promotion?: PieceSymbol): boolean => {
    if (!interactive || !onMove || from === to) return false;
    const piece = chess.get(from);
    if (!piece) return false;

    const isPromotion =
      piece.type === "p" &&
      ((piece.color === "w" && to[1] === "8") || (piece.color === "b" && to[1] === "1"));

    if (isPromotion && !promotion) {
      // Verifica se é realmente um lance legal antes de abrir o seletor de promoção
      const legal = chess
        .moves({ square: from, verbose: true })
        .some((m) => m.to === to && m.promotion);
      if (!legal) return false;
      setPendingPromotion({ from, to });
      return false;
    }

    const accepted = onMove(from, to, promotion);
    if (accepted) {
      setSelectedSquare(null);
      setPendingPromotion(null);
    }
    return accepted;
  };

  return (
    <div className={`relative w-full select-none ${className ?? ""}`}>
      <div className="aspect-square w-full overflow-hidden rounded-xl border border-white/10 bg-[#0d1118] shadow-2xl shadow-black/50">
        <Chessboard
          options={{
            position: fen,
            boardOrientation: orientation,
            allowDragging: interactive,
            allowDrawingArrows,
            arrows,
            squareStyles,
            clearArrowsOnPositionChange: true,
            darkSquareStyle: { backgroundColor: theme.darkSquare },
            lightSquareStyle: { backgroundColor: theme.lightSquare },
            boardStyle: { borderRadius: "0.75rem" },
            animationDurationInMs: 180,
            arrowOptions: {
              colors: {
                default: theme.accentArrow,
                shift: "#f59e0b",
                ctrl: "#22d3ee",
                alt: "#ef4444",
                meta: "#a855f7",
              },
              color: theme.accentArrow,
              secondaryColor: "#f59e0b",
              tertiaryColor: "#22d3ee",
              arrowLengthReducerDenominator: 8,
              sameTargetArrowLengthReducerDenominator: 4,
              arrowWidthDenominator: 5.5,
              activeArrowWidthMultiplier: 1.05,
              opacity: 0.88,
              activeOpacity: 0.92,
              arrowStartOffset: 0.25,
            },
            onPieceDrop: ({ sourceSquare, targetSquare }) => {
              if (!targetSquare) return false;
              return tryAttemptMove(sourceSquare as Square, targetSquare as Square);
            },
            onSquareClick: ({ square }) => {
              if (!interactive || !onMove) return;
              const sq = square as Square;
              if (selectedSquare && legalTargets.has(sq)) {
                tryAttemptMove(selectedSquare, sq);
                return;
              }
              const clickedPiece = chess.get(sq);
              if (clickedPiece && clickedPiece.color === chess.turn()) {
                setSelectedSquare((prev) => (prev === sq ? null : sq));
              } else {
                setSelectedSquare(null);
              }
            },
          }}
        />
      </div>

      {/* Modal rápido de promoção */}
      {pendingPromotion && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-black/70 backdrop-blur-[2px]"
          role="dialog"
          aria-label="Escolher peça para promoção"
        >
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/15 bg-[#10141d] p-4 shadow-2xl">
            <span className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
              Promover peão para:
            </span>
            <div className="flex gap-2">
              {PROMOTION_PIECES.map((p) => (
                <button
                  key={p.symbol}
                  type="button"
                  onClick={() =>
                    tryAttemptMove(pendingPromotion.from, pendingPromotion.to, p.symbol)
                  }
                  aria-label={`Promover para ${p.label}`}
                  className="flex h-14 w-14 flex-col items-center justify-center rounded-xl border border-white/15 bg-white/5 text-2xl text-white transition hover:border-emerald-400 hover:bg-emerald-500/20"
                >
                  <span>{p.glyph}</span>
                  <span className="text-[10px] font-medium text-slate-300">{p.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingPromotion(null)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
