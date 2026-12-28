"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Chess, type PieceSymbol } from "chess.js";
import {
  BookOpen,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { XequeBoard } from "@/components/chess/XequeBoard";
import { CLASSIC_TRAPS, OPENING_LINES, type OpeningLine, type TrapDefinition } from "@/data/openings";
import { computeNextSrs, isLineDueForReview, type SrsEntry } from "@/lib/training/srs";
import { cn } from "@/lib/utils";
import type { BoardArrow } from "@/types/chess";

const SRS_STORAGE_KEY = "xeque2_opening_srs_v1";

export function OpeningsTrainer() {
  const { profile, awardReward } = useAuth();
  const [tab, setTab] = useState<"repertoire" | "traps">("repertoire");

  // Repertório SRS
  const [srsMap, setSrsMap] = useState<Record<string, SrsEntry>>({});
  const [selectedLine, setSelectedLine] = useState<OpeningLine>(OPENING_LINES[0]);
  const [lineStep, setLineStep] = useState(0);
  const [lineFen, setLineFen] = useState(() => new Chess().fen());
  const [lineStatus, setLineStatus] = useState<"playing" | "done">("playing");
  const [lineFeedback, setLineFeedback] = useState<string | null>(null);
  const [lineLastMove, setLineLastMove] = useState<{ from: string; to: string } | null>(null);
  const [showLineHint, setShowLineHint] = useState(false);

  // Pegadinhas & Armadilhas
  const [selectedTrap, setSelectedTrap] = useState<TrapDefinition>(CLASSIC_TRAPS[0]);
  const [trapMode, setTrapMode] = useState<"apply" | "defend">("apply");
  const [trapStep, setTrapStep] = useState(0);
  const [trapFen, setTrapFen] = useState(CLASSIC_TRAPS[0].apply.fen);
  const [trapStatus, setTrapStatus] = useState<"playing" | "done">("playing");
  const [trapFeedback, setTrapFeedback] = useState<string | null>(null);
  const [trapLastMove, setTrapLastMove] = useState<{ from: string; to: string } | null>(null);
  const [showTrapHint, setShowTrapHint] = useState(false);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SRS_STORAGE_KEY);
      if (raw) setSrsMap(JSON.parse(raw) as Record<string, SrsEntry>);
    } catch {
      // ignore
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const resetLine = (line: OpeningLine) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setSelectedLine(line);
    setShowLineHint(false);
    setLineStatus("playing");
    setLineFeedback(null);
    setLineLastMove(null);

    const chess = new Chess();
    if (line.color === "b") {
      // Executa o 1º lance das Brancas automaticamente
      const first = line.movesUci[0];
      const m = chess.move({ from: first.slice(0, 2), to: first.slice(2, 4) });
      setLineFen(chess.fen());
      setLineStep(1);
      if (m) setLineLastMove({ from: m.from, to: m.to });
    } else {
      setLineFen(chess.fen());
      setLineStep(0);
    }
  };

  const resetTrap = (trap: TrapDefinition, mode: "apply" | "defend") => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setSelectedTrap(trap);
    setTrapMode(mode);
    setTrapStep(0);
    setTrapFen(trap[mode].fen);
    setTrapStatus("playing");
    setTrapFeedback(null);
    setTrapLastMove(null);
    setShowTrapHint(false);
  };

  const handleLineMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    if (lineStatus === "done") return false;
    const expected = selectedLine.movesUci[lineStep];
    if (!expected) return false;

    try {
      const chess = new Chess(lineFen);
      const move = chess.move({ from, to, promotion: promotion ?? "q" });
      if (!move) return false;

      const played = `${move.from}${move.to}${move.promotion ?? ""}`.toLowerCase();
      if (played.slice(0, 4) !== expected.slice(0, 4)) {
        setLineFeedback(
          `Na linha principal da ${selectedLine.name}, não jogamos ${move.san}. Use a dica se precisar!`
        );
        return false;
      }

      setLineFen(chess.fen());
      setLineLastMove({ from, to });
      setLineFeedback(`Exato! ${move.san}`);

      const oppMove = selectedLine.movesUci[lineStep + 1];
      if (!oppMove) {
        setLineStatus("done");
        setLineFeedback(`Linha completa! Avalie sua memória abaixo para agendar a revisão (SRS).`);
        void awardReward(10, 15);
        return true;
      }

      timerRef.current = window.setTimeout(() => {
        try {
          const c2 = new Chess(chess.fen());
          const reply = c2.move({
            from: oppMove.slice(0, 2),
            to: oppMove.slice(2, 4),
            promotion: (oppMove[4] as PieceSymbol) || "q",
          });
          if (reply) {
            setLineFen(c2.fen());
            setLineLastMove({ from: reply.from, to: reply.to });
            if (lineStep + 2 >= selectedLine.movesUci.length) {
              setLineStatus("done");
              setLineFeedback(
                `Linha completa! Avalie sua memória abaixo para agendar a revisão (SRS).`
              );
              void awardReward(10, 15);
            } else {
              setLineStep(lineStep + 2);
            }
          }
        } catch {
          // ignore
        }
      }, 380);
      return true;
    } catch {
      return false;
    }
  };

  const rateSrs = (rating: "again" | "good" | "easy") => {
    const entry = computeNextSrs(srsMap[selectedLine.id], selectedLine.id, rating);
    const updated = { ...srsMap, [selectedLine.id]: entry };
    setSrsMap(updated);
    try {
      localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    setLineFeedback(
      rating === "again"
        ? "Marcada para revisão imediata!"
        : `Agendada para revisar em ${entry.intervalDays} ${
            entry.intervalDays === 1 ? "dia" : "dias"
          }!`
    );
  };

  const activeTrapSide = selectedTrap[trapMode];

  const handleTrapMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    if (trapStatus === "done") return false;
    const expected = activeTrapSide.movesUci[trapStep];
    if (!expected) return false;

    try {
      const chess = new Chess(trapFen);
      const move = chess.move({ from, to, promotion: promotion ?? "q" });
      if (!move) return false;

      const played = `${move.from}${move.to}`.toLowerCase();
      if (played !== expected.slice(0, 4).toLowerCase()) {
        setTrapFeedback(`Quase! ${move.san} não é o lance crítico da armadilha.`);
        return false;
      }

      setTrapFen(chess.fen());
      setTrapLastMove({ from, to });

      const oppMove = activeTrapSide.movesUci[trapStep + 1];
      if (!oppMove) {
        setTrapStatus("done");
        setShowTrapHint(false);
        setTrapFeedback(`Perfeito! ${activeTrapSide.explanation} (+10 moedas, +15 XP)`);
        void awardReward(10, 15);
        return true;
      }

      setTrapFeedback(`Correto (${move.san})! Continue o golpe.`);
      timerRef.current = window.setTimeout(() => {
        try {
          const c2 = new Chess(chess.fen());
          const reply = c2.move({
            from: oppMove.slice(0, 2),
            to: oppMove.slice(2, 4),
            promotion: (oppMove[4] as PieceSymbol) || "q",
          });
          if (reply) {
            setTrapFen(c2.fen());
            setTrapLastMove({ from: reply.from, to: reply.to });
            setTrapStep(trapStep + 2);
          }
        } catch {
          // ignore
        }
      }, 400);
      return true;
    } catch {
      return false;
    }
  };

  const lineArrows: BoardArrow[] = useMemo(() => {
    if (!showLineHint || lineStatus === "done") return [];
    const expected = selectedLine.movesUci[lineStep];
    if (!expected) return [];
    return [{ startSquare: expected.slice(0, 2), endSquare: expected.slice(2, 4), color: "#10b981" }];
  }, [showLineHint, lineStatus, selectedLine.movesUci, lineStep]);

  const trapArrows: BoardArrow[] = useMemo(() => {
    if (!showTrapHint || trapStatus === "done") return [];
    const expected = activeTrapSide.movesUci[trapStep];
    if (!expected) return [];
    return [{ startSquare: expected.slice(0, 2), endSquare: expected.slice(2, 4), color: "#f59e0b" }];
  }, [showTrapHint, trapStatus, activeTrapSide.movesUci, trapStep]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Treinador de Aberturas &amp; Armadilhas
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Memorize seu repertório com repetição espaçada (SRS) e aprenda tanto a aplicar quanto a
          se defender das pegadinhas clássicas.
        </p>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setTab("repertoire")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition sm:text-sm",
            tab === "repertoire"
              ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
              : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
          )}
        >
          <BookOpen className="h-4 w-4" />
          Repertório (SRS)
        </button>
        <button
          type="button"
          onClick={() => setTab("traps")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition sm:text-sm",
            tab === "traps"
              ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
              : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
          )}
        >
          <Sparkles className="h-4 w-4" />
          Pegadinhas e Armadilhas
        </button>
      </div>

      {tab === "repertoire" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,520px)_1fr]">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#10141d] px-3.5 py-2.5 text-xs">
              <span className="font-bold text-white">
                {selectedLine.name} ({selectedLine.eco})
              </span>
              <span className="text-emerald-300">
                Você joga de {selectedLine.color === "w" ? "Brancas" : "Pretas"}
              </span>
            </div>

            <XequeBoard
              fen={lineFen}
              orientation={selectedLine.color === "b" ? "black" : "white"}
              themeId={profile?.selected_board_theme}
              interactive={lineStatus !== "done"}
              onMove={handleLineMove}
              lastMove={lineLastMove}
              arrows={lineArrows}
            />

            {lineFeedback && (
              <div
                aria-live="polite"
                className={cn(
                  "flex items-start gap-2 rounded-xl border p-3 text-xs",
                  lineStatus === "done" || lineFeedback.startsWith("Exato") || lineFeedback.startsWith("Agendada")
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                    : "border-red-500/35 bg-red-500/10 text-red-200"
                )}
              >
                {lineStatus === "done" || lineFeedback.startsWith("Exato") ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                )}
                <span>{lineFeedback}</span>
              </div>
            )}

            {lineStatus === "done" && (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => rateSrs("again")}
                  className="rounded-xl border border-red-500/35 bg-red-500/15 py-2 text-xs font-bold text-red-200 hover:bg-red-500/25"
                >
                  Rever já
                </button>
                <button
                  type="button"
                  onClick={() => rateSrs("good")}
                  className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                >
                  Bom (+SRS)
                </button>
                <button
                  type="button"
                  onClick={() => rateSrs("easy")}
                  className="rounded-xl border border-cyan-500/35 bg-cyan-500/15 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                >
                  Fácil
                </button>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowLineHint((v) => !v)}
                disabled={lineStatus === "done"}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40"
              >
                <Lightbulb className="h-4 w-4" />
                {showLineHint ? "Ocultar dica" : "Mostrar próximo lance"}
              </button>
              <button
                type="button"
                onClick={() => resetLine(selectedLine)}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
              <h2 className="text-sm font-bold text-white">Ideia Principal</h2>
              <p className="mt-1 text-xs text-slate-300">{selectedLine.summary}</p>
              <p className="mt-2 font-mono text-[11px] text-emerald-300">
                {selectedLine.movesSan.slice(0, Math.max(0, lineStep)).join(" ") || "Início da linha"}
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-white/10 bg-[#10141d] p-4">
              <h2 className="text-sm font-bold text-white">Linhas do Repertório</h2>
              {OPENING_LINES.map((line) => {
                const entry = srsMap[line.id];
                const due = isLineDueForReview(entry);
                const active = selectedLine.id === line.id;
                return (
                  <button
                    key={line.id}
                    type="button"
                    onClick={() => resetLine(line)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition",
                      active
                        ? "border-emerald-400/60 bg-emerald-500/15 text-white"
                        : "border-white/[0.08] bg-[#090b10] text-slate-200 hover:border-white/20"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">
                        {line.name}{" "}
                        <span className="font-mono text-[10px] text-slate-400">{line.eco}</span>
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {line.color === "w" ? "Brancas" : "Pretas"} • {line.difficulty}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                        due
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-emerald-500/20 text-emerald-300"
                      )}
                    >
                      {due ? "Revisar" : `${entry?.intervalDays ?? 1}d`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,520px)_1fr]">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#10141d] px-3.5 py-2.5 text-xs">
              <span className="font-bold text-white">{selectedTrap.name}</span>
              <div className="flex gap-1 rounded-lg bg-[#090b10] p-0.5">
                <button
                  type="button"
                  onClick={() => resetTrap(selectedTrap, "apply")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition",
                    trapMode === "apply"
                      ? "bg-amber-400 text-[#1c1300]"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  <Swords className="h-3 w-3" />
                  Aplicar
                </button>
                <button
                  type="button"
                  onClick={() => resetTrap(selectedTrap, "defend")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition",
                    trapMode === "defend"
                      ? "bg-cyan-400 text-[#04242b]"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  <Shield className="h-3 w-3" />
                  Se defender
                </button>
              </div>
            </div>

            <XequeBoard
              fen={trapFen}
              orientation={activeTrapSide.playerColor === "b" ? "black" : "white"}
              themeId={profile?.selected_board_theme}
              interactive={trapStatus !== "done"}
              onMove={handleTrapMove}
              lastMove={trapLastMove}
              arrows={trapArrows}
            />

            {trapFeedback && (
              <div
                aria-live="polite"
                className={cn(
                  "flex items-start gap-2 rounded-xl border p-3 text-xs",
                  trapStatus === "done" || trapFeedback.startsWith("Correto")
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                    : "border-red-500/35 bg-red-500/10 text-red-200"
                )}
              >
                {trapStatus === "done" || trapFeedback.startsWith("Correto") ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                )}
                <span>{trapFeedback}</span>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowTrapHint((v) => !v)}
                disabled={trapStatus === "done"}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40"
              >
                <Lightbulb className="h-4 w-4" />
                {showTrapHint ? "Ocultar dica" : "Dica"}
              </button>
              <button
                type="button"
                onClick={() => resetTrap(selectedTrap, trapMode)}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
              <h2 className="text-sm font-bold text-white">
                {trapMode === "apply" ? "Modo: Aplicar Armadilha" : "Modo: Desarmar Armadilha"}
              </h2>
              <p className="mt-1 text-xs text-slate-300">{activeTrapSide.hint}</p>
            </div>

            <div className="space-y-2 rounded-2xl border border-white/10 bg-[#10141d] p-4">
              <h2 className="text-sm font-bold text-white">Catálogo de Pegadinhas</h2>
              {CLASSIC_TRAPS.map((trap) => {
                const active = selectedTrap.id === trap.id;
                return (
                  <button
                    key={trap.id}
                    type="button"
                    onClick={() => resetTrap(trap, trapMode)}
                    className={cn(
                      "w-full rounded-xl border p-3 text-left transition",
                      active
                        ? "border-amber-400/60 bg-amber-500/15 text-white"
                        : "border-white/[0.08] bg-[#090b10] text-slate-200 hover:border-white/20"
                    )}
                  >
                    <p className="text-xs font-bold">{trap.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{trap.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
