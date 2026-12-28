"use client";

import { useMemo, useState } from "react";
import { Chess, type PieceSymbol } from "chess.js";
import {
  CheckCircle2,
  Lightbulb,
  Puzzle,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { XequeBoard } from "@/components/chess/XequeBoard";
import { STARTER_PERSONAL_PUZZLES } from "@/lib/integrations/handoff";
import { cn } from "@/lib/utils";
import type { BoardArrow } from "@/types/chess";

export function PersonalPuzzlesPanel() {
  const {
    profile,
    personalPuzzles,
    addPersonalPuzzles,
    recordPersonalPuzzleAttempt,
    deletePersonalPuzzle,
  } = useAuth();

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [status, setStatus] = useState<"idle" | "solved" | "wrong">("idle");
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [boardFenOverride, setBoardFenOverride] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  const safeIndex =
    personalPuzzles.length === 0 ? 0 : Math.min(selectedIndex, personalPuzzles.length - 1);
  const active = personalPuzzles[safeIndex] ?? null;

  const displayFen = boardFenOverride ?? active?.fen ?? new Chess().fen();

  const arrows: BoardArrow[] = useMemo(() => {
    if (!active || !showHint || status === "solved") return [];
    const uci = active.best_move_uci;
    if (uci.length < 4) return [];
    return [{ startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color: "#10b981" }];
  }, [active, showHint, status]);

  const selectPuzzle = (idx: number) => {
    setSelectedIndex(idx);
    setStatus("idle");
    setShowHint(false);
    setFeedback(null);
    setBoardFenOverride(null);
    setLastMove(null);
  };

  const handleLoadStarters = async () => {
    await addPersonalPuzzles(STARTER_PERSONAL_PUZZLES.map((p) => ({ ...p, saved_game_id: null })));
    selectPuzzle(0);
  };

  const handleMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    if (!active || status === "solved") return false;
    try {
      const game = new Chess(active.fen);
      const move = game.move({ from, to, promotion: promotion ?? "q" });
      if (!move) return false;

      const playedUci = `${move.from}${move.to}${move.promotion ?? ""}`.toLowerCase();
      const targetUci = active.best_move_uci.toLowerCase();

      if (playedUci === targetUci || (playedUci.slice(0, 4) === targetUci.slice(0, 4) && targetUci.length === 4)) {
        setBoardFenOverride(game.fen());
        setLastMove({ from, to });
        setStatus("solved");
        setShowHint(false);
        setFeedback(`Acertou! ${move.san} era o melhor lance. +10 moedas e +15 XP!`);
        void recordPersonalPuzzleAttempt(active.id, true);
        return true;
      }

      setStatus("wrong");
      setFeedback(
        `${move.san} não é a melhor correção. Tente novamente ou clique em "Ver dica".`
      );
      void recordPersonalPuzzleAttempt(active.id, false);
      return false;
    } catch {
      return false;
    }
  };

  if (!active) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-[#10141d] p-10 text-center">
        <Puzzle className="mx-auto mb-3 h-9 w-9 text-amber-400" />
        <h3 className="text-lg font-bold text-white">Sua Fábrica de Puzzles ainda está vazia</h3>
        <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
          Sempre que você revisar uma partida no <strong>Analisador Stockfish</strong>, cada
          capivarada (<code className="text-red-300">??</code>) será salva automaticamente aqui para
          você treinar exatamente os seus próprios erros.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadStarters}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-[#1c1300] transition hover:bg-amber-300"
          >
            <Sparkles className="h-4 w-4" />
            Carregar 3 exemplos para testar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,520px)_1fr]">
      {/* Tabuleiro do erro */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#10141d] px-3.5 py-2.5 text-xs">
          <span>
            Jogue de{" "}
            <strong className="text-white">
              {active.player_color === "w" ? "Brancas" : "Pretas"}
            </strong>{" "}
            • Na partida você jogou{" "}
            <code className="whitespace-nowrap rounded bg-red-500/20 px-1.5 py-0.5 font-mono font-bold text-red-300">
              {active.blunder_move} ??
            </code>
          </span>
          <span className="font-mono text-slate-400">
            #{safeIndex + 1}/{personalPuzzles.length}
          </span>
        </div>

        <XequeBoard
          fen={displayFen}
          orientation={active.player_color === "b" ? "black" : "white"}
          themeId={profile?.selected_board_theme}
          interactive={status !== "solved"}
          onMove={handleMove}
          lastMove={lastMove}
          arrows={arrows}
        />

        {feedback && (
          <div
            aria-live="polite"
            className={cn(
              "flex items-start gap-2 rounded-xl border p-3 text-xs",
              status === "solved"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                : "border-red-500/35 bg-red-500/10 text-red-200"
            )}
          >
            {status === "solved" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            )}
            <span>{feedback}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            disabled={status === "solved"}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40"
          >
            <Lightbulb className="h-4 w-4" />
            {showHint ? "Ocultar dica" : "Ver dica"}
          </button>
          <button
            type="button"
            onClick={() => selectPuzzle(safeIndex)}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Resetar
          </button>
          {status === "solved" && safeIndex < personalPuzzles.length - 1 && (
            <button
              type="button"
              onClick={() => selectPuzzle(safeIndex + 1)}
              className="flex-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-[#052e1c] transition hover:bg-emerald-400"
            >
              Próximo erro →
            </button>
          )}
        </div>
      </div>

      {/* Fila de erros salvos */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#10141d] p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Fila de Correção</h3>
            <p className="text-[11px] text-slate-400">
              {personalPuzzles.length}{" "}
              {personalPuzzles.length === 1 ? "posição salva" : "posições salvas"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadStarters}
            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:bg-white/10"
          >
            + Exemplos
          </button>
        </div>

        <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
          {personalPuzzles.map((p, idx) => {
            const isCurrent = idx === safeIndex;
            const solved = p.solved_count > 0;
            return (
              <div
                key={p.id}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl border p-3 transition",
                  isCurrent
                    ? "border-emerald-400/50 bg-emerald-500/10"
                    : "border-white/[0.08] bg-[#090b10] hover:border-white/20"
                )}
              >
                <button
                  type="button"
                  onClick={() => selectPuzzle(idx)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-red-300">
                      {p.blunder_move} ??
                    </span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                      {p.player_color === "w" ? "Brancas" : "Pretas"}
                    </span>
                    {solved && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-label="Resolvido" />
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Acertos: {p.solved_count}/{p.attempts_count} • Tema:{" "}
                    {p.theme.replace(/_/g, " ")}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void deletePersonalPuzzle(p.id);
                    if (safeIndex >= personalPuzzles.length - 1) setSelectedIndex(0);
                  }}
                  title="Remover puzzle"
                  aria-label="Remover puzzle da fila"
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-500/15 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
