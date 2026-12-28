"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Cpu,
  FlipVertical2,
  Loader2,
  Play,
  Puzzle,
  Save,
  Sparkles,
  Square,
  Upload,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { EvalChart } from "@/components/analyzer/EvalChart";
import { EvalBar } from "@/components/chess/EvalBar";
import { MoveList } from "@/components/chess/MoveList";
import { XequeBoard } from "@/components/chess/XequeBoard";
import { MoveBadge } from "@/components/ui/Badge";
import {
  CLASSIFICATION_META,
  classifyMove,
  finalizeGameReview,
  formatEvalLabel,
  scoreToEffectiveCp,
  uciToSan,
} from "@/lib/chess/analysis";
import { extractPgnMetadata, parsePgnSafe, SAMPLE_PGNS } from "@/lib/chess/pgn";
import { getSharedStockfish, type EngineInfo } from "@/lib/chess/stockfishClient";
import { consumePendingAnalysis } from "@/lib/integrations/handoff";
import { cn } from "@/lib/utils";
import type {
  AnalyzedMove,
  BoardArrow,
  EngineScore,
  GameReviewResult,
  MoveClassification,
  ParsedPgn,
} from "@/types/chess";

const SUMMARY_ORDER: MoveClassification[] = [
  "brilliant",
  "great",
  "best",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
];

const INITIAL_SCORE: EngineScore = {
  cp: 20,
  mate: null,
  depth: 0,
  bestMoveUci: null,
  pv: [],
};

interface PgnAnalyzerProps {
  initialPgn?: string;
}

export function PgnAnalyzer({ initialPgn }: PgnAnalyzerProps) {
  const { profile, saveAnalyzedGame, addPersonalPuzzles } = useAuth();
  const [pgnText, setPgnText] = useState(initialPgn || SAMPLE_PGNS[0].pgn);
  const [parsed, setParsed] = useState<ParsedPgn>(() =>
    parsePgnSafe(initialPgn || SAMPLE_PGNS[0].pgn)
  );
  const [source, setSource] = useState<"manual" | "lichess" | "chesscom">("manual");
  const [externalGameId, setExternalGameId] = useState<string | null>(null);
  const [userColorFilter, setUserColorFilter] = useState<"w" | "b" | "both">("both");
  const [savedPuzzleNotice, setSavedPuzzleNotice] = useState<number | null>(null);
  const [currentPly, setCurrentPly] = useState(0);
  const [orientation, setOrientation] = useState<"white" | "black">("white");
  const [depth, setDepth] = useState<number>(10);

  const [review, setReview] = useState<GameReviewResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [engineInfo, setEngineInfo] = useState<EngineInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [liveEval, setLiveEval] = useState<EngineScore>(INITIAL_SCORE);
  const [showBestArrow, setShowBestArrow] = useState(true);

  const abortRef = useRef<AbortController | null>(null);

  // Recebe partida importada com 1 clique do Raio-X (Lichess / Chess.com)
  useEffect(() => {
    const pending = consumePendingAnalysis();
    if (!pending) return;
    setPgnText(pending.pgn);
    setSource(pending.source);
    setExternalGameId(pending.externalGameId);
    setUserColorFilter(pending.userColor);
    if (pending.userColor === "b") setOrientation("black");
    else setOrientation("white");
    const result = parsePgnSafe(pending.pgn);
    setParsed(result);
    setReview(null);
    setCurrentPly(0);
    setError(result.error);
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Atalhos de teclado para navegar pelos lances (←, →, Home, End)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["TEXTAREA", "INPUT", "SELECT"].includes(target.tagName)) return;
      if (e.key === "ArrowLeft") {
        setCurrentPly((p) => Math.max(0, p - 1));
      } else if (e.key === "ArrowRight") {
        setCurrentPly((p) => Math.min(parsed.positions.length, p + 1));
      } else if (e.key === "Home") {
        setCurrentPly(0);
      } else if (e.key === "End") {
        setCurrentPly(parsed.positions.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [parsed.positions.length]);

  const currentFen = useMemo(() => {
    if (currentPly === 0 || parsed.positions.length === 0) return parsed.initialFen;
    return parsed.positions[Math.min(currentPly, parsed.positions.length) - 1].fenAfter;
  }, [currentPly, parsed]);

  const currentAnalyzedMove: AnalyzedMove | null = useMemo(() => {
    if (!review || currentPly === 0) return null;
    return review.moves[currentPly - 1] ?? null;
  }, [review, currentPly]);

  const activeLastMove = useMemo(() => {
    if (currentPly === 0 || parsed.positions.length === 0) return null;
    const p = parsed.positions[Math.min(currentPly, parsed.positions.length) - 1];
    return { from: p.from, to: p.to };
  }, [currentPly, parsed]);

  const displayedScore: EngineScore = useMemo(() => {
    if (currentAnalyzedMove) return currentAnalyzedMove.evalAfter;
    if (review && currentPly === 0 && review.moves[0]) return review.moves[0].evalBefore;
    return liveEval;
  }, [currentAnalyzedMove, review, currentPly, liveEval]);

  const boardArrows: BoardArrow[] = useMemo(() => {
    if (!showBestArrow || !currentAnalyzedMove) return [];
    const arrows: BoardArrow[] = [];
    const best = currentAnalyzedMove.bestMoveUci;
    if (best && best.length >= 4 && best.toLowerCase() !== currentAnalyzedMove.uci.toLowerCase()) {
      arrows.push({
        startSquare: best.slice(0, 2),
        endSquare: best.slice(2, 4),
        color: "#10b981",
      });
    }
    if (
      currentAnalyzedMove.classification === "blunder" ||
      currentAnalyzedMove.classification === "mistake"
    ) {
      arrows.push({
        startSquare: currentAnalyzedMove.from,
        endSquare: currentAnalyzedMove.to,
        color: currentAnalyzedMove.classification === "blunder" ? "#ef4444" : "#f97316",
      });
    }
    return arrows;
  }, [showBestArrow, currentAnalyzedMove]);

  const handleLoadPgn = useCallback((textToLoad: string) => {
    abortRef.current?.abort();
    setAnalyzing(false);
    setSaveMessage(null);
    setError(null);
    setPgnText(textToLoad);
    const result = parsePgnSafe(textToLoad);
    setParsed(result);
    setReview(null);
    setCurrentPly(0);
    setLiveEval(INITIAL_SCORE);
    if (result.error) {
      setError(result.error);
    }
  }, []);

  const handleRunAnalysis = useCallback(async () => {
    const nextParsed = parsePgnSafe(pgnText);
    setParsed(nextParsed);
    if (nextParsed.error || nextParsed.positions.length === 0) {
      setError(nextParsed.error || "Cole um PGN válido para analisar.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setError(null);
    setSaveMessage(null);
    setReview(null);
    setAnalyzing(true);
    setProgress({ current: 0, total: nextParsed.positions.length + 1 });

    try {
      const engine = getSharedStockfish();
      const info = await engine.init();
      setEngineInfo(info);

      // Limita profundidade por posição em partidas muito longas para manter fluidez no mobile
      const totalPlies = nextParsed.positions.length;
      const effectiveDepth = totalPlies > 80 ? Math.min(depth, 9) : depth;

      const evals: EngineScore[] = [];
      const startScore = await engine.evaluateFen(nextParsed.initialFen, {
        depth: effectiveDepth,
        signal: controller.signal,
        onUpdate: (s) => setLiveEval(s),
      });
      evals.push(startScore);
      setProgress({ current: 1, total: totalPlies + 1 });

      const rawMoves: Omit<AnalyzedMove, "isTurningPoint">[] = [];

      for (let i = 0; i < totalPlies; i++) {
        if (controller.signal.aborted) break;
        const pos = nextParsed.positions[i];
        const isMate = pos.san.includes("#");

        let evalAfter: EngineScore;
        if (isMate) {
          evalAfter = {
            cp: pos.color === "w" ? 10000 : -10000,
            mate: 0,
            depth: effectiveDepth,
            bestMoveUci: null,
            pv: [],
          };
        } else {
          evalAfter = await engine.evaluateFen(pos.fenAfter, {
            depth: effectiveDepth,
            signal: controller.signal,
            onUpdate: (s) => setLiveEval(s),
          });
        }

        const evalBefore = evals[i];
        evals.push(evalAfter);

        const classified = classifyMove({
          fenBefore: pos.fenBefore,
          fenAfter: pos.fenAfter,
          color: pos.color,
          playedUci: pos.uci,
          toSquare: pos.to,
          evalBefore,
          evalAfter,
          isMateDelivered: isMate,
        });

        rawMoves.push({
          ...pos,
          evalBefore,
          evalAfter,
          bestMoveUci: evalBefore.bestMoveUci,
          bestMoveSan: uciToSan(pos.fenBefore, evalBefore.bestMoveUci),
          winPercentLoss: classified.winPercentLoss,
          cpLoss: classified.cpLoss,
          classification: classified.classification,
        });

        setProgress({ current: i + 2, total: totalPlies + 1 });
      }

      if (controller.signal.aborted) return;

      const finalReview = finalizeGameReview(nextParsed.headers, rawMoves, effectiveDepth);
      setReview(finalReview);
      setCurrentPly(finalReview.turningPointPly ?? 1);

      // Fábrica de Puzzles: salva automaticamente capivaradas (??) do jogador
      const blunderPuzzles = finalReview.moves
        .filter((m) => {
          if (m.classification !== "blunder") return false;
          if (!m.bestMoveUci || m.bestMoveUci.length < 4) return false;
          if (m.bestMoveUci.toLowerCase() === m.uci.toLowerCase()) return false;
          return userColorFilter === "both" ? true : m.color === userColorFilter;
        })
        .map((m) => ({
          saved_game_id: null,
          fen: m.fenBefore,
          blunder_move: m.san,
          best_move_uci: m.bestMoveUci!,
          best_move_san: m.bestMoveSan,
          eval_before_cp: scoreToEffectiveCp(m.evalBefore),
          eval_after_cp: scoreToEffectiveCp(m.evalAfter),
          player_color: m.color,
          theme: "erro_proprio",
          solved_count: 0,
          attempts_count: 0,
        }));

      if (blunderPuzzles.length > 0) {
        const res = await addPersonalPuzzles(blunderPuzzles);
        if (res.added > 0) setSavedPuzzleNotice(res.added);
      } else {
        setSavedPuzzleNotice(0);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(
        err instanceof Error ? err.message : "Erro ao executar o Stockfish no navegador."
      );
    } finally {
      if (!controller.signal.aborted) {
        setAnalyzing(false);
      }
    }
  }, [pgnText, depth, userColorFilter, addPersonalPuzzles]);

  const handleStopAnalysis = () => {
    abortRef.current?.abort();
    getSharedStockfish().stop();
    setAnalyzing(false);
  };

  const handleSaveGame = async () => {
    if (!review) return;
    const meta = extractPgnMetadata(review.headers);
    const { error: saveErr } = await saveAnalyzedGame({
      source,
      external_game_id: externalGameId,
      white_player: meta.white,
      black_player: meta.black,
      result: meta.result,
      opening_name: meta.opening,
      eco: meta.eco,
      time_control: meta.timeControl,
      pgn: pgnText.trim(),
      white_accuracy: review.whiteAccuracy,
      black_accuracy: review.blackAccuracy,
      summary_counts: {
        white: review.whiteCounts,
        black: review.blackCounts,
      },
      turning_point_ply: review.turningPointPly,
      played_at: null,
    });
    setSaveMessage(saveErr ? `Erro ao salvar: ${saveErr}` : "Partida salva no seu histórico!");
  };

  const meta = extractPgnMetadata(parsed.headers);
  const progressPct =
    progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Revisão de Partida
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Análise pós-jogo com Stockfish WASM rodando{" "}
            <strong className="text-emerald-300">100% no seu navegador</strong> (zero custo de
            servidor).
          </p>
        </div>
        {engineInfo && (
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Cpu className="h-3.5 w-3.5" />
            Stockfish{" "}
            {engineInfo.mode === "multi-thread"
              ? "Multi-Thread"
              : engineInfo.mode === "single-thread"
                ? "Single-Thread Lite"
                : "ASM.js"}
          </div>
        )}
      </div>

      {/* Layout Principal */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
        {/* Coluna Esquerda: Tabuleiro + EvalBar + Controles */}
        <div className="flex flex-col gap-3">
          {/* Barra superior de jogadores */}
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#10141d] px-3.5 py-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-semibold text-white">
              <span
                className={cn(
                  "h-3 w-3 rounded-sm border border-white/30",
                  orientation === "white" ? "bg-slate-800" : "bg-slate-100"
                )}
              />
              <span>{orientation === "white" ? meta.black : meta.white}</span>
            </div>
            {review && (
              <span className="font-mono text-xs font-bold text-emerald-300">
                Precisão: {orientation === "white" ? review.blackAccuracy : review.whiteAccuracy}%
              </span>
            )}
          </div>

          {/* EvalBar + Tabuleiro */}
          <div className="flex items-stretch gap-2">
            <div className="hidden sm:flex">
              <EvalBar score={displayedScore} orientation={orientation} analyzing={analyzing} />
            </div>
            <div className="min-w-0 flex-1">
              <XequeBoard
                fen={currentFen}
                orientation={orientation}
                themeId={profile?.selected_board_theme}
                interactive={false}
                lastMove={activeLastMove}
                arrows={boardArrows}
                allowDrawingArrows
              />
            </div>
          </div>

          <div className="sm:hidden">
            <EvalBar score={displayedScore} layout="horizontal" analyzing={analyzing} />
          </div>

          {/* Jogador de baixo */}
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#10141d] px-3.5 py-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-semibold text-white">
              <span
                className={cn(
                  "h-3 w-3 rounded-sm border border-white/30",
                  orientation === "white" ? "bg-slate-100" : "bg-slate-800"
                )}
              />
              <span>{orientation === "white" ? meta.white : meta.black}</span>
            </div>
            {review && (
              <span className="font-mono text-xs font-bold text-emerald-300">
                Precisão: {orientation === "white" ? review.whiteAccuracy : review.blackAccuracy}%
              </span>
            )}
          </div>

          {/* Controles de navegação */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#10141d] p-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPly(0)}
                disabled={currentPly === 0}
                aria-label="Ir para o início"
                className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronsLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPly((p) => Math.max(0, p - 1))}
                disabled={currentPly === 0}
                aria-label="Lance anterior"
                className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[4.5rem] text-center font-mono text-xs text-slate-400">
                {currentPly}/{parsed.positions.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setCurrentPly((p) => Math.min(parsed.positions.length, p + 1))
                }
                disabled={currentPly >= parsed.positions.length}
                aria-label="Próximo lance"
                className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPly(parsed.positions.length)}
                disabled={currentPly >= parsed.positions.length}
                aria-label="Ir para o final"
                className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronsRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {review?.turningPointPly && (
                <button
                  type="button"
                  onClick={() => setCurrentPly(review.turningPointPly!)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
                >
                  <Zap className="h-3.5 w-3.5 fill-amber-400" />
                  Virada
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowBestArrow((v) => !v)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition",
                  showBestArrow
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-white/10 bg-white/5 text-slate-400"
                )}
              >
                Setas
              </button>
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}
                aria-label="Inverter tabuleiro"
                className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/10"
              >
                <FlipVertical2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Feedback do lance selecionado */}
          {currentAnalyzedMove && (
            <div
              className={cn(
                "rounded-xl border p-3.5",
                currentAnalyzedMove.isTurningPoint
                  ? "border-amber-500/40 bg-amber-950/20"
                  : "border-white/10 bg-[#10141d]"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-white">
                    {currentAnalyzedMove.moveNumber}.
                    {currentAnalyzedMove.color === "b" ? ".." : ""} {currentAnalyzedMove.san}
                  </span>
                  <MoveBadge classification={currentAnalyzedMove.classification} showLabel size="md" />
                  {currentAnalyzedMove.isTurningPoint && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                      <Zap className="h-3 w-3 fill-amber-400" />
                      Ponto de virada
                    </span>
                  )}
                </div>
                <span className="font-mono text-xs font-semibold text-slate-300">
                  {formatEvalLabel(currentAnalyzedMove.evalBefore)} →{" "}
                  <strong className="text-white">
                    {formatEvalLabel(currentAnalyzedMove.evalAfter)}
                  </strong>
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-300">
                {CLASSIFICATION_META[currentAnalyzedMove.classification].description}
                {currentAnalyzedMove.bestMoveSan &&
                  currentAnalyzedMove.bestMoveUci?.toLowerCase() !==
                    currentAnalyzedMove.uci.toLowerCase() && (
                    <>
                      {" "}
                      A engine preferia{" "}
                      <strong className="font-mono text-emerald-300">
                        {currentAnalyzedMove.bestMoveSan}
                      </strong>{" "}
                      (seta verde no tabuleiro).
                    </>
                  )}
              </p>
            </div>
          )}

          {review && (
            <EvalChart
              moves={review.moves}
              currentPly={currentPly}
              onSelectPly={setCurrentPly}
            />
          )}
        </div>

        {/* Coluna Direita: Entrada PGN, Resumo da Revisão e Lista de Lances */}
        <div className="flex flex-col gap-4">
          {/* Painel PGN */}
          <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label htmlFor="pgn-input" className="text-sm font-bold text-white">
                Importar PGN
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="user-color-filter" className="text-[11px] text-slate-400">
                  Suas peças
                </label>
                <select
                  id="user-color-filter"
                  value={userColorFilter}
                  onChange={(e) => setUserColorFilter(e.target.value as "w" | "b" | "both")}
                  disabled={analyzing}
                  className="rounded-lg border border-white/10 bg-[#090b10] px-2 py-1 text-xs font-medium text-white"
                >
                  <option value="both">Ambas</option>
                  <option value="w">Brancas</option>
                  <option value="b">Pretas</option>
                </select>
                <label htmlFor="engine-depth" className="text-[11px] text-slate-400">
                  Profundidade
                </label>
                <select
                  id="engine-depth"
                  value={depth}
                  onChange={(e) => setDepth(Number(e.target.value))}
                  disabled={analyzing}
                  className="rounded-lg border border-white/10 bg-[#090b10] px-2 py-1 text-xs font-medium text-white"
                >
                  <option value={8}>Rápida (D8)</option>
                  <option value={10}>Padrão (D10)</option>
                  <option value={12}>Forte (D12)</option>
                  <option value={14}>Profunda (D14)</option>
                </select>
              </div>
            </div>

            <textarea
              id="pgn-input"
              rows={4}
              value={pgnText}
              onChange={(e) => setPgnText(e.target.value)}
              placeholder='Cole aqui o PGN da sua partida (ex.: 1. e4 e5 2. Nf3 Nc6 ...)'
              className="w-full resize-y rounded-xl border border-white/10 bg-[#090b10] p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600"
            />

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {SAMPLE_PGNS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadPgn(sample.pgn)}
                  disabled={analyzing}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                >
                  <Upload className="mr-1 inline h-3 w-3" />
                  {sample.title}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {analyzing ? (
                <button
                  type="button"
                  onClick={handleStopAnalysis}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500/20 px-4 py-2.5 text-sm font-bold text-red-300 ring-1 ring-red-500/40 transition hover:bg-red-500/30"
                >
                  <Square className="h-4 w-4 fill-current" />
                  Parar ({progressPct}%)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRunAnalysis}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-[#052e1c] shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Revisar Partida com Stockfish
                </button>
              )}

              {review && (
                <button
                  type="button"
                  onClick={handleSaveGame}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
                >
                  <Save className="h-4 w-4" />
                  Salvar
                </button>
              )}
            </div>

            {analyzing && (
              <div className="mt-3 space-y-1.5" aria-live="polite">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                    Avaliando posição {progress.current} de {progress.total}...
                  </span>
                  <span className="font-mono font-bold text-emerald-300">{progressPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {error && (
              <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
                {error}
              </p>
            )}

            {saveMessage && (
              <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-200">
                {saveMessage}
              </p>
            )}

            {savedPuzzleNotice !== null && savedPuzzleNotice > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-950/25 p-3 text-xs text-red-200">
                <span className="inline-flex items-center gap-1.5">
                  <Puzzle className="h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    <strong>{savedPuzzleNotice}</strong>{" "}
                    {savedPuzzleNotice === 1 ? "capivarada salva" : "capivaradas salvas"} na
                    Fábrica de Puzzles!
                  </span>
                </span>
                <Link
                  href="/integrations?tab=puzzles"
                  className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-[#1c1300] transition hover:bg-amber-300"
                >
                  Treinar meus erros
                </Link>
              </div>
            )}
          </div>

          {/* Resumo da Revisão (precisão + contagem por tipo) */}
          {review && (
            <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  Resumo da Revisão
                </h2>
                <span className="text-[11px] text-slate-400">Prof. D{review.depthUsed}</span>
              </div>

              <div className="mb-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-white/10 bg-[#161c28] p-3 text-center">
                  <p className="text-[11px] font-medium text-slate-400">Brancas ({meta.white})</p>
                  <p className="mt-0.5 font-mono text-2xl font-extrabold text-white">
                    {review.whiteAccuracy}%
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#161c28] p-3 text-center">
                  <p className="text-[11px] font-medium text-slate-400">Pretas ({meta.black})</p>
                  <p className="mt-0.5 font-mono text-2xl font-extrabold text-white">
                    {review.blackAccuracy}%
                  </p>
                </div>
              </div>

              <div className="divide-y divide-white/[0.05] text-xs">
                {SUMMARY_ORDER.map((key) => {
                  const m = CLASSIFICATION_META[key];
                  return (
                    <div
                      key={key}
                      className="grid grid-cols-[1fr_3.5rem_3.5rem] items-center py-1.5"
                    >
                      <span className="flex items-center gap-2">
                        <MoveBadge classification={key} />
                        <span className="text-slate-300">{m.label}</span>
                      </span>
                      <span className="text-center font-mono font-bold text-white">
                        {review.whiteCounts[key]}
                      </span>
                      <span className="text-center font-mono font-bold text-slate-300">
                        {review.blackCounts[key]}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2.5 text-[10px] leading-relaxed text-slate-500">
                * Precisão aproximada calculada localmente com fórmula sigmoide aberta (estilo
                Lichess) a partir do Stockfish Lite WASM.
              </p>
            </div>
          )}

          {/* Lista de lances */}
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-bold text-white">Lances da Partida</h2>
            <MoveList
              moves={
                review
                  ? review.moves.map((m) => ({
                      ply: m.ply,
                      moveNumber: m.moveNumber,
                      color: m.color,
                      san: m.san,
                      classification: m.classification,
                      isTurningPoint: m.isTurningPoint,
                    }))
                  : parsed.positions.map((p) => ({
                      ply: p.ply,
                      moveNumber: p.moveNumber,
                      color: p.color,
                      san: p.san,
                    }))
              }
              currentPly={currentPly}
              onSelectPly={setCurrentPly}
              className="max-h-[320px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
