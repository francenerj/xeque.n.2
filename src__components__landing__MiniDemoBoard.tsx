"use client";

import { useState } from "react";
import Link from "next/link";
import { Chess, type PieceSymbol } from "chess.js";
import { CheckCircle2, Microscope, RotateCcw, Sparkles } from "lucide-react";
import { XequeBoard } from "@/components/chess/XequeBoard";
import { EvalBar } from "@/components/chess/EvalBar";
import { MoveBadge } from "@/components/ui/Badge";
import type { BoardArrow, EngineScore } from "@/types/chess";

// Posição clássica de mate em 1: Brancas jogam Qxf7# (Mate do Pastor)
const DEMO_MATE_FEN = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
const DEMO_AFTER_MATE_FEN = "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4";

export function MiniDemoBoard() {
  const [fen, setFen] = useState(DEMO_MATE_FEN);
  const [status, setStatus] = useState<"playing" | "solved" | "wrong">("playing");
  const [showHint, setShowHint] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<string>("Encontre o xeque-mate em 1 lance das Brancas!");

  const evalScore: EngineScore =
    status === "solved"
      ? { cp: 10000, mate: 0, depth: 18, bestMoveUci: null, pv: [] }
      : { cp: 9950, mate: 1, depth: 14, bestMoveUci: "h5f7", pv: ["h5f7"] };

  const arrows: BoardArrow[] =
    showHint && status !== "solved"
      ? [{ startSquare: "h5", endSquare: "f7", color: "#10b981" }]
      : [];

  const handleMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    if (status === "solved") return false;
    try {
      const game = new Chess(DEMO_MATE_FEN);
      const move = game.move({ from, to, promotion: promotion ?? "q" });
      if (!move) return false;

      if (game.isCheckmate()) {
        setFen(game.fen());
        setLastMove({ from, to });
        setStatus("solved");
        setFeedback("Xeque-mate! Você aplicou Qxf7# em 1 lance.");
        return true;
      }

      setStatus("wrong");
      setFeedback(`Quase! ${move.san} não dá mate imediato. Tente outra casa (dica: mire em f7).`);
      return false;
    } catch {
      return false;
    }
  };

  const reset = () => {
    setFen(DEMO_MATE_FEN);
    setStatus("playing");
    setShowHint(false);
    setLastMove(null);
    setFeedback("Encontre o xeque-mate em 1 lance das Brancas!");
  };

  const showInstantReview = () => {
    setFen(DEMO_AFTER_MATE_FEN);
    setLastMove({ from: "h5", to: "f7" });
    setStatus("solved");
    setShowHint(false);
    setFeedback("Revisão rápida: 4. Qxf7# — lance fatal aproveitando a fraqueza em f7.");
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#10141d]/90 p-3 shadow-2xl shadow-emerald-950/30 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          <span className="text-xs font-semibold text-slate-200">Teste agora — sem login</span>
        </div>
        {status === "solved" ? (
          <MoveBadge classification="brilliant" showLabel size="sm" />
        ) : (
          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
            Mate em 1
          </span>
        )}
      </div>

      <div className="flex items-stretch gap-2">
        <div className="hidden sm:flex">
          <EvalBar score={evalScore} orientation="white" className="h-auto" />
        </div>
        <div className="min-w-0 flex-1">
          <XequeBoard
            fen={fen}
            orientation="white"
            interactive={status !== "solved"}
            onMove={handleMove}
            lastMove={lastMove}
            arrows={arrows}
            allowDrawingArrows
          />
        </div>
      </div>

      <div className="mt-2 sm:hidden">
        <EvalBar score={evalScore} layout="horizontal" />
      </div>

      <div className="mt-3 flex flex-col gap-2.5">
        <div
          aria-live="polite"
          className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
            status === "solved"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
              : status === "wrong"
                ? "border-amber-500/35 bg-amber-500/10 text-amber-200"
                : "border-white/10 bg-white/[0.03] text-slate-300"
          }`}
        >
          {status === "solved" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span>{feedback}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {status !== "solved" && (
            <>
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
              >
                {showHint ? "Ocultar seta" : "Ver dica"}
              </button>
              <button
                type="button"
                onClick={showInstantReview}
                className="flex-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                Ver revisão
              </button>
            </>
          )}
          {status === "solved" && (
            <Link
              href="/analyze"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-[#052e1c] transition hover:bg-emerald-400"
            >
              <Microscope className="h-3.5 w-3.5" />
              Analisar minha partida
            </Link>
          )}
          <button
            type="button"
            onClick={reset}
            aria-label="Reiniciar demonstração"
            className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
