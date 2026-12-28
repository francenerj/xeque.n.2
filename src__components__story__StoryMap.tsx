"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Chess, type PieceSymbol } from "chess.js";
import {
  CheckCircle2,
  Coins,
  Lightbulb,
  Map,
  RotateCcw,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { XequeBoard } from "@/components/chess/XequeBoard";
import { STORY_KINGDOMS, type StoryLesson } from "@/data/story";
import { cn } from "@/lib/utils";
import type { BoardArrow } from "@/types/chess";

const STORY_STORAGE_KEY = "xeque2_story_progress_v1";

export function StoryMap() {
  const { profile, awardReward } = useAuth();
  const [completed, setCompleted] = useState<Record<string, number>>({});
  const [activeLesson, setActiveLesson] = useState<StoryLesson>(
    STORY_KINGDOMS[0].lessons[0]
  );
  const [boardFen, setBoardFen] = useState(STORY_KINGDOMS[0].lessons[0].fen);
  const [stepIdx, setStepIdx] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [status, setStatus] = useState<"playing" | "done">("playing");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const replyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORY_STORAGE_KEY);
      if (raw) setCompleted(JSON.parse(raw) as Record<string, number>);
    } catch {
      // ignore
    }
    return () => {
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    };
  }, []);

  const totalLessons = STORY_KINGDOMS.reduce((sum, k) => sum + k.lessons.length, 0);
  const completedCount = Object.keys(completed).length;

  const openLesson = (lesson: StoryLesson) => {
    if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    setActiveLesson(lesson);
    setBoardFen(lesson.fen);
    setStepIdx(0);
    setMistakes(0);
    setShowHint(false);
    setStatus("playing");
    setFeedback(null);
    setLastMove(null);
  };

  const handleMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    if (status === "done") return false;
    const expected = activeLesson.moves[stepIdx];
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
        setMistakes((m) => m + 1);
        setFeedback(`${move.san} não conclui esta lição. Releia a dica e tente de novo!`);
        return false;
      }

      setBoardFen(game.fen());
      setLastMove({ from, to });

      const oppMove = activeLesson.moves[stepIdx + 1];
      if (oppMove) {
        setFeedback(`Boa! (${move.san}) — Agora complete o golpe final.`);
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
        return true;
      }

      const stars = mistakes === 0 && !showHint ? 3 : mistakes <= 1 ? 2 : 1;
      const isFirstClear = !completed[activeLesson.id];
      const bestStars = Math.max(completed[activeLesson.id] ?? 0, stars);
      const updated = { ...completed, [activeLesson.id]: bestStars };
      setCompleted(updated);
      try {
        localStorage.setItem(STORY_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      if (isFirstClear) {
        void awardReward(activeLesson.coinsReward, activeLesson.xpReward);
      }

      setStatus("done");
      setShowHint(false);
      setFeedback(
        isFirstClear
          ? `Lição concluída com ${stars} estrelas! +${activeLesson.coinsReward} moedas e +${activeLesson.xpReward} XP.`
          : `Lição refeita com ${stars} estrelas!`
      );
      return true;
    } catch {
      return false;
    }
  };

  const hintArrow: BoardArrow[] = useMemo(() => {
    if (!showHint || status === "done") return [];
    const expected = activeLesson.moves[stepIdx];
    if (!expected || expected.length < 4) return [];
    return [{ startSquare: expected.slice(0, 2), endSquare: expected.slice(2, 4), color: "#f59e0b" }];
  }, [showHint, status, activeLesson.moves, stepIdx]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <Map className="h-3.5 w-3.5" />
            Modo História RPG
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Do Zero ao Mestre
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Lições curtas e interativas de ~2 min para dominar as táticas mais decisivas do xadrez.
          </p>
        </div>

        <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/25 px-4 py-2.5 text-right">
          <p className="text-[11px] text-emerald-200/80">Progresso Geral</p>
          <p className="font-mono text-lg font-extrabold text-white">
            {completedCount}/{totalLessons} lições
          </p>
        </div>
      </div>

      {/* Mapa dos Reinos */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {STORY_KINGDOMS.map((kingdom) => (
          <div
            key={kingdom.id}
            className={cn(
              "rounded-2xl border bg-gradient-to-br p-4",
              kingdom.accentClass
            )}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-slate-200 uppercase">
                {kingdom.badge}
              </span>
              <span className="font-mono text-[11px] text-slate-300">
                {kingdom.lessons.filter((l) => completed[l.id]).length}/{kingdom.lessons.length}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-extrabold text-white">{kingdom.title}</h2>
            <p className="mt-1 text-xs text-slate-300">{kingdom.subtitle}</p>

            <div className="mt-3 space-y-2">
              {kingdom.lessons.map((lesson) => {
                const stars = completed[lesson.id] ?? 0;
                const isSelected = activeLesson.id === lesson.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => openLesson(lesson)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition",
                      isSelected
                        ? "border-emerald-400 bg-emerald-500/20 text-white"
                        : "border-white/10 bg-[#090b10]/70 text-slate-200 hover:bg-white/10"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">
                        {lesson.order}. {lesson.title}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {lesson.concept} • {lesson.durationLabel}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={cn(
                            "h-3.5 w-3.5",
                            s <= stars
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-700"
                          )}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Área da Lição Interativa */}
      <div className="grid grid-cols-1 gap-6 rounded-3xl border border-white/10 bg-[#10141d] p-4 sm:p-6 lg:grid-cols-[minmax(0,480px)_1fr]">
        <div className="flex flex-col gap-3">
          <XequeBoard
            fen={boardFen}
            orientation={activeLesson.orientation}
            themeId={profile?.selected_board_theme}
            interactive={status !== "done"}
            onMove={handleMove}
            lastMove={lastMove}
            arrows={hintArrow}
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              disabled={status === "done"}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-40"
            >
              <Lightbulb className="h-4 w-4" />
              {showHint ? "Ocultar seta" : "Ver dica"}
            </button>
            <button
              type="button"
              onClick={() => openLesson(activeLesson)}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Refazer
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              <Sparkles className="h-3 w-3" />
              {activeLesson.concept}
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-white">{activeLesson.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {activeLesson.explanation}
            </p>
            <div className="mt-4 rounded-xl border border-white/10 bg-[#090b10] p-3.5 text-xs text-slate-300">
              <strong className="text-amber-300">Objetivo:</strong> {activeLesson.hint}
            </div>

            {feedback && (
              <div
                aria-live="polite"
                className={cn(
                  "mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs",
                  status === "done" || feedback.startsWith("Boa")
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                    : "border-red-500/35 bg-red-500/10 text-red-200"
                )}
              >
                {status === "done" || feedback.startsWith("Boa") ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                )}
                <span>{feedback}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-yellow-200">
              <Coins className="h-4 w-4" />+{activeLesson.coinsReward} moedas
            </span>
            <span className="font-mono font-semibold text-emerald-300">
              +{activeLesson.xpReward} XP
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
