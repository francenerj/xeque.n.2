"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Chess, type PieceSymbol } from "chess.js";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Heart,
  Lightbulb,
  Play,
  Puzzle,
  RotateCcw,
  Shield,
  Timer,
  Trophy,
  XCircle,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { XequeBoard } from "@/components/chess/XequeBoard";
import puzzlesRaw from "@/data/puzzles.json";
import { cn } from "@/lib/utils";
import type { BoardArrow } from "@/types/chess";

interface PuzzleItem {
  id: string;
  title: string;
  fen: string;
  moves: string[];
  playerColor: "w" | "b";
  rating: number;
  themes: string[];
  hint: string;
}

const PUZZLES = puzzlesRaw as PuzzleItem[];

const THEME_LABELS: Record<string, string> = {
  all: "Todos",
  mate_em_1: "Mate em 1",
  mate_em_2: "Mate em 2",
  sacrificio: "Sacrifícios",
  garfo: "Garfos",
  cravada: "Cravadas",
  final_torre: "Finais de Torre",
  ataque: "Ataque",
};

type ModeKey = "daily" | "rush" | "survival" | "thematic";

interface LeaderboardEntry {
  displayName: string;
  solveTimeMs: number;
  mistakes: number;
  isMe?: boolean;
}

const RECORDS_KEY = "xeque2_puzzle_records_v1";
const DAILY_KEY = "xeque2_daily_submissions_v1";

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getDailyPuzzle(): PuzzleItem {
  const dateStr = getTodayKey();
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return PUZZLES[hash % PUZZLES.length];
}

function formatMs(ms: number): string {
  const secs = Math.floor(ms / 1000);
  const tenths = Math.floor((ms % 1000) / 100);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m${String(s).padStart(2, "0")}s` : `${s}.${tenths}s`;
}

function formatCountdown(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function PuzzlesHub() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("mode") as ModeKey | null;
  const initialMode: ModeKey =
    initialParam && ["daily", "rush", "survival", "thematic"].includes(initialParam)
      ? initialParam
      : "daily";

  const { profile, awardReward } = useAuth();

  const [mode, setMode] = useState<ModeKey>(initialMode);
  const [theme, setTheme] = useState<string>("all");
  const [queue, setQueue] = useState<PuzzleItem[]>(() => [getDailyPuzzle()]);
  const [queueIdx, setQueueIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [boardFen, setBoardFen] = useState(() => getDailyPuzzle().fen);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [status, setStatus] = useState<"ready" | "playing" | "solved" | "failed" | "finished">(
    "playing"
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  // Rush & Sobrevivência
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(180);
  const [rushBest, setRushBest] = useState(0);
  const [survivalBest, setSurvivalBest] = useState(0);

  // Desafio diário
  const [dailyMistakes, setDailyMistakes] = useState(0);
  const [dailyElapsedMs, setDailyElapsedMs] = useState(0);
  const [dailySolvedToday, setDailySolvedToday] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const dailyStartRef = useRef<number>(Date.now());
  const replyTimerRef = useRef<number | null>(null);

  const activePuzzle = queue[queueIdx] ?? getDailyPuzzle();

  // Carrega recordes e leaderboard local
  useEffect(() => {
    try {
      const recRaw = localStorage.getItem(RECORDS_KEY);
      if (recRaw) {
        const rec = JSON.parse(recRaw) as { rush?: number; survival?: number };
        setRushBest(rec.rush ?? 0);
        setSurvivalBest(rec.survival ?? 0);
      }
      const dailyRaw = localStorage.getItem(DAILY_KEY);
      const today = getTodayKey();
      const baseBoard: LeaderboardEntry[] = [
        { displayName: "DamaDeFerroBR", solveTimeMs: 4200, mistakes: 0 },
        { displayName: "PeaoPassado", solveTimeMs: 6800, mistakes: 0 },
        { displayName: "CapivaraEvoluido", solveTimeMs: 11500, mistakes: 1 },
      ];
      if (dailyRaw) {
        const saved = JSON.parse(dailyRaw) as Record<string, LeaderboardEntry>;
        if (saved[today]) {
          setDailySolvedToday(true);
          setDailyElapsedMs(saved[today].solveTimeMs);
          baseBoard.push({ ...saved[today], isMe: true });
        }
      }
      setLeaderboard(baseBoard.sort((a, b) => a.solveTimeMs - b.solveTimeMs));
    } catch {
      // ignore
    }
  }, []);

  // Cleanup timer resposta automática
  useEffect(() => {
    return () => {
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    };
  }, []);

  // Cronômetro do Puzzle Rush (3 min)
  useEffect(() => {
    if (mode !== "rush" || status !== "playing") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setStatus("finished");
          setFeedback(`Tempo esgotado! Você acertou ${score} puzzles.`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, status, score]);

  const saveRecord = useCallback((kind: "rush" | "survival", nextScore: number) => {
    try {
      const recRaw = localStorage.getItem(RECORDS_KEY);
      const cur = recRaw ? (JSON.parse(recRaw) as { rush?: number; survival?: number }) : {};
      const best = Math.max(cur[kind] ?? 0, nextScore);
      const updated = { ...cur, [kind]: best };
      localStorage.setItem(RECORDS_KEY, JSON.stringify(updated));
      if (kind === "rush") setRushBest(best);
      else setSurvivalBest(best);
    } catch {
      // ignore
    }
  }, []);

  const setupMode = useCallback(
    (nextMode: ModeKey, nextTheme?: string) => {
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
      const activeTheme = nextTheme ?? theme;
      setMode(nextMode);
      if (nextTheme) setTheme(nextTheme);
      setShowHint(false);
      setFeedback(null);
      setLastMove(null);
      setStepIdx(0);
      setScore(0);
      setLives(3);
      setTimeLeft(180);

      if (nextMode === "daily") {
        const dp = getDailyPuzzle();
        setQueue([dp]);
        setQueueIdx(0);
        setBoardFen(dp.fen);
        setStatus("playing");
        dailyStartRef.current = Date.now();
        return;
      }

      if (nextMode === "rush" || nextMode === "survival") {
        const ordered = [...PUZZLES].sort((a, b) => a.rating - b.rating);
        setQueue(ordered);
        setQueueIdx(0);
        setBoardFen(ordered[0].fen);
        setStatus("playing");
        return;
      }

      const pool =
        activeTheme === "all"
          ? PUZZLES
          : PUZZLES.filter((p) => p.themes.includes(activeTheme));
      const finalPool = pool.length > 0 ? pool : PUZZLES;
      setQueue(finalPool);
      setQueueIdx(0);
      setBoardFen(finalPool[0].fen);
      setStatus("playing");
    },
    [theme]
  );

  // Sincroniza query param `?mode=` ao entrar na página
  useEffect(() => {
    setupMode(initialMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const advanceToNextPuzzle = useCallback(() => {
    if (queueIdx + 1 >= queue.length) {
      if (mode === "rush" || mode === "survival") {
        setStatus("finished");
        setFeedback(`Parabéns! Você zerou todos os ${queue.length} puzzles da rodada!`);
      } else {
        setQueueIdx(0);
        setStepIdx(0);
        setBoardFen(queue[0].fen);
        setLastMove(null);
        setShowHint(false);
        setStatus("playing");
        setFeedback(null);
      }
      return;
    }
    const nextP = queue[queueIdx + 1];
    setQueueIdx(queueIdx + 1);
    setStepIdx(0);
    setBoardFen(nextP.fen);
    setLastMove(null);
    setShowHint(false);
    setStatus("playing");
    setFeedback(null);
  }, [queue, queueIdx, mode]);

  const handlePuzzleSolved = useCallback(() => {
    setShowHint(false);
    if (mode === "daily") {
      const elapsed = Math.max(800, Date.now() - dailyStartRef.current);
      setDailyElapsedMs(elapsed);
      setStatus("solved");
      setFeedback(
        `Desafio Diário concluído em ${formatMs(elapsed)}! +20 moedas e +30 XP.`
      );
      if (!dailySolvedToday) {
        setDailySolvedToday(true);
        void awardReward(20, 30);
        const me: LeaderboardEntry = {
          displayName: profile?.display_name || "Você",
          solveTimeMs: elapsed,
          mistakes: dailyMistakes,
          isMe: true,
        };
        try {
          const today = getTodayKey();
          const prev = JSON.parse(localStorage.getItem(DAILY_KEY) || "{}") as Record<
            string,
            LeaderboardEntry
          >;
          prev[today] = me;
          localStorage.setItem(DAILY_KEY, JSON.stringify(prev));
        } catch {
          // ignore
        }
        setLeaderboard((prev) =>
          [...prev.filter((e) => !e.isMe), me].sort((a, b) => a.solveTimeMs - b.solveTimeMs)
        );
      }
      return;
    }

    const nextScore = score + 1;
    setScore(nextScore);
    if (mode === "rush") saveRecord("rush", nextScore);
    if (mode === "survival") saveRecord("survival", nextScore);
    void awardReward(5, 10);

    if (mode === "rush" || mode === "survival") {
      setFeedback(`Correto! (+5 moedas) — Próximo puzzle!`);
      replyTimerRef.current = window.setTimeout(() => {
        advanceToNextPuzzle();
      }, 650);
    } else {
      setStatus("solved");
      setFeedback(`Acertou! "${activePuzzle.title}" resolvido. +5 moedas e +10 XP!`);
    }
  }, [
    mode,
    dailySolvedToday,
    dailyMistakes,
    profile?.display_name,
    score,
    saveRecord,
    awardReward,
    advanceToNextPuzzle,
    activePuzzle.title,
  ]);

  const handleMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    if (status !== "playing") return false;
    const expected = activePuzzle.moves[stepIdx];
    if (!expected) return false;

    try {
      const game = new Chess(boardFen);
      const move = game.move({ from, to, promotion: promotion ?? "q" });
      if (!move) return false;

      const playedUci = `${move.from}${move.to}${move.promotion ?? ""}`.toLowerCase();
      const targetUci = expected.toLowerCase();

      const matched =
        playedUci === targetUci ||
        (targetUci.length === 4 && playedUci.slice(0, 4) === targetUci);

      if (!matched) {
        if (mode === "daily") setDailyMistakes((m) => m + 1);
        if (mode === "rush" || mode === "survival") {
          const nextLives = lives - 1;
          setLives(nextLives);
          if (nextLives <= 0) {
            setStatus("finished");
            setFeedback(
              `Fim de jogo! 3 erros atingidos. Pontuação final: ${score} acertos.`
            );
          } else {
            setFeedback(`Ops! ${move.san} não é a solução. Restam ${nextLives} vidas.`);
          }
        } else {
          setFeedback(`${move.san} não é a melhor continuação. Tente novamente!`);
        }
        return false;
      }

      setBoardFen(game.fen());
      setLastMove({ from, to });

      // Há resposta automática do oponente? (puzzles multi-lance)
      const oppMove = activePuzzle.moves[stepIdx + 1];
      if (oppMove) {
        setFeedback(`Ótimo lance (${move.san})! Agora finalize a sequência.`);
        replyTimerRef.current = window.setTimeout(() => {
          try {
            const g2 = new Chess(game.fen());
            const reply = g2.move({
              from: oppMove.slice(0, 2),
              to: oppMove.slice(2, 4),
              promotion: (oppMove[4] as PieceSymbol) || "q",
            });
            if (reply) {
              setBoardFen(g2.fen());
              setLastMove({ from: reply.from, to: reply.to });
              setStepIdx(stepIdx + 2);
            }
          } catch {
            // ignore
          }
        }, 420);
      } else {
        handlePuzzleSolved();
      }

      return true;
    } catch {
      return false;
    }
  };

  const hintArrow: BoardArrow[] = useMemo(() => {
    if (!showHint || status !== "playing") return [];
    const expected = activePuzzle.moves[stepIdx];
    if (!expected || expected.length < 4) return [];
    return [{ startSquare: expected.slice(0, 2), endSquare: expected.slice(2, 4), color: "#10b981" }];
  }, [showHint, status, activePuzzle.moves, stepIdx]);

  const modes: Array<{
    key: ModeKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    desc: string;
  }> = [
    { key: "daily", label: "Desafio Diário", icon: Calendar, desc: "1 problema/dia + ranking" },
    { key: "rush", label: "Puzzle Rush", icon: Timer, desc: "3 min • máx. acertos" },
    { key: "survival", label: "Sobrevivência", icon: Shield, desc: "Até errar 3 vezes" },
    { key: "thematic", label: "Temáticos", icon: Puzzle, desc: "Por tática específica" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Puzzles Ilimitados
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Dataset JSON inicial validado ({PUZZLES.length} táticas reais), pronto para expansão com a
          base aberta do Lichess.
        </p>
      </div>

      {/* Seletor de Modos */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {modes.map((m) => {
          const Icon = m.icon;
          const active = mode === m.key;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => setupMode(m.key)}
              className={cn(
                "flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition",
                active
                  ? "border-emerald-400/60 bg-emerald-500/15 text-white"
                  : "border-white/10 bg-[#10141d] text-slate-300 hover:bg-white/5"
              )}
            >
              <div className="flex items-center gap-2">
                <Icon className={cn("h-4 w-4", active ? "text-emerald-300" : "text-slate-400")} />
                <span className="text-sm font-bold">{m.label}</span>
              </div>
              <span className="text-[11px] text-slate-400">{m.desc}</span>
            </button>
          );
        })}
      </div>

      {/* Filtros de Tema (modo temático) */}
      {mode === "thematic" && (
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(THEME_LABELS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setupMode("thematic", key)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition",
                theme === key
                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                  : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,540px)_1fr]">
        {/* Tabuleiro */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#10141d] px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-white">
              {activePuzzle.title}{" "}
              <span className="ml-1 font-mono text-[11px] text-slate-400">
                ({activePuzzle.rating})
              </span>
            </span>
            <span className="font-semibold text-emerald-300">
              {activePuzzle.playerColor === "w" ? "Brancas jogam" : "Pretas jogam"}
            </span>
          </div>

          <XequeBoard
            fen={boardFen}
            orientation={activePuzzle.playerColor === "b" ? "black" : "white"}
            themeId={profile?.selected_board_theme}
            interactive={status === "playing"}
            onMove={handleMove}
            lastMove={lastMove}
            arrows={hintArrow}
          />

          {feedback && (
            <div
              aria-live="polite"
              className={cn(
                "flex items-start gap-2 rounded-xl border p-3 text-xs",
                status === "solved" || feedback.startsWith("Correto") || feedback.startsWith("Ótimo")
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                  : status === "finished"
                    ? "border-amber-500/35 bg-amber-500/10 text-amber-200"
                    : "border-red-500/35 bg-red-500/10 text-red-200"
              )}
            >
              {status === "solved" || feedback.startsWith("Correto") ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              )}
              <span>{feedback}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {status === "playing" && (
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20"
              >
                <Lightbulb className="h-4 w-4" />
                {showHint ? "Ocultar dica" : "Dica"}
              </button>
            )}

            {(status === "solved" || status === "playing") && mode === "thematic" && (
              <button
                type="button"
                onClick={advanceToNextPuzzle}
                className="flex-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-[#052e1c] transition hover:bg-emerald-400"
              >
                Próximo puzzle →
              </button>
            )}

            <button
              type="button"
              onClick={() => setupMode(mode)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {status === "finished" ? "Jogar novamente" : "Reiniciar"}
            </button>
          </div>
        </div>

        {/* Painel lateral: placar / ranking diário */}
        <div className="flex flex-col gap-4">
          {(mode === "rush" || mode === "survival") && (
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4 text-center">
                <p className="text-[11px] text-slate-400">Acertos</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-300">{score}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4 text-center">
                <p className="text-[11px] text-slate-400">Vidas</p>
                <div className="mt-2 flex items-center justify-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <Heart
                      key={i}
                      className={cn(
                        "h-5 w-5",
                        i < lives ? "fill-red-500 text-red-500" : "text-slate-700"
                      )}
                    />
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4 text-center">
                <p className="text-[11px] text-slate-400">
                  {mode === "rush" ? "Tempo" : "Recorde"}
                </p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-amber-300">
                  {mode === "rush" ? formatCountdown(timeLeft) : survivalBest}
                </p>
              </div>
            </div>
          )}

          {mode === "rush" && (
            <div className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-amber-950/15 px-4 py-3 text-xs text-amber-200">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Trophy className="h-4 w-4 text-amber-400" />
                Seu melhor no Rush (3 min)
              </span>
              <span className="font-mono text-base font-extrabold">{rushBest}</span>
            </div>
          )}

          {/* Dica textual */}
          <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
              <Zap className="h-4 w-4 text-emerald-400" />
              Contexto do Puzzle
            </h2>
            <p className="mt-1.5 text-xs text-slate-300">{activePuzzle.hint}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {activePuzzle.themes.map((t) => (
                <span
                  key={t}
                  className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-300"
                >
                  {THEME_LABELS[t] ?? t}
                </span>
              ))}
            </div>
          </div>

          {/* Ranking do Desafio Diário */}
          {mode === "daily" && (
            <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                  <Flame className="h-4 w-4 text-amber-400" />
                  Ranking do Desafio Diário
                </h2>
                <span className="font-mono text-[11px] text-slate-400">{getTodayKey()}</span>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={`${entry.displayName}-${idx}`}
                    className={cn(
                      "flex items-center justify-between py-2.5 text-xs",
                      entry.isMe && "text-emerald-300 font-bold"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 font-mono text-[11px] font-bold">
                        {idx + 1}
                      </span>
                      <span>
                        {entry.displayName} {entry.isMe ? "(você)" : ""}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                      {formatMs(entry.solveTimeMs)}
                    </span>
                  </div>
                ))}
              </div>
              {dailySolvedToday && (
                <p className="mt-3 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                  Você já concluiu o desafio de hoje em <strong>{formatMs(dailyElapsedMs)}</strong>.
                  Experimente o <strong>Puzzle Rush</strong> para continuar treinando!
                </p>
              )}
              {!dailySolvedToday && (
                <button
                  type="button"
                  onClick={() => setupMode("rush")}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  <Play className="h-3.5 w-3.5" />
                  Aquecer no Puzzle Rush (3 min)
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
