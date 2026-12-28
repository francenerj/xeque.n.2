"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type PieceSymbol } from "chess.js";
import {
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  FlipVertical2,
  Loader2,
  Palette,
  RefreshCw,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { EvalBar } from "@/components/chess/EvalBar";
import { MoveList } from "@/components/chess/MoveList";
import { XequeBoard } from "@/components/chess/XequeBoard";
import { formatEvalLabel, uciToSan } from "@/lib/chess/analysis";
import { getSharedStockfish, type EngineInfo } from "@/lib/chess/stockfishClient";
import { BOARD_THEMES, cn } from "@/lib/utils";
import type { BoardArrow, BoardThemeId, EngineScore } from "@/types/chess";

const START_SCORE: EngineScore = { cp: 0, mate: null, depth: 0, bestMoveUci: null, pv: [] };

export function FreePlayBoard() {
  const { profile, unlockedCosmetics, updateLocalOrRemoteProfile } = useAuth();
  const [fen, setFen] = useState(() => new Chess().fen());
  const [orientation, setOrientation] = useState<"white" | "black">("white");
  const [themeId, setThemeId] = useState<BoardThemeId>(
    (profile?.selected_board_theme as BoardThemeId) || "emerald"
  );
  const [history, setHistory] = useState<
    Array<{ ply: number; moveNumber: number; color: "w" | "b"; san: string; from: string; to: string }>
  >([]);
  const [fenStack, setFenStack] = useState<string[]>([new Chess().fen()]);
  const [engineEnabled, setEngineEnabled] = useState(true);
  const [engineScore, setEngineScore] = useState<EngineScore>(START_SCORE);
  const [engineInfo, setEngineInfo] = useState<EngineInfo | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [copiedFen, setCopiedFen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const isGameOver = chess.isGameOver();
  const isCheckmate = chess.isCheckmate();
  const turn = chess.turn();

  const gameStatus = useMemo(() => {
    if (isCheckmate) {
      return `Xeque-mate! ${turn === "w" ? "Pretas" : "Brancas"} venceram.`;
    }
    if (chess.isStalemate()) return "Empate por afogamento.";
    if (chess.isDraw()) return "Empate (repetição, material insuficiente ou 50 lances).";
    if (chess.inCheck()) {
      return `Xeque! Vez das ${turn === "w" ? "Brancas" : "Pretas"}.`;
    }
    return `Vez das ${turn === "w" ? "Brancas" : "Pretas"}.`;
  }, [chess, isCheckmate, turn]);

  useEffect(() => {
    if (!engineEnabled) {
      abortRef.current?.abort();
      setEvaluating(false);
      setEngineError(null);
      return;
    }

    if (isGameOver) {
      abortRef.current?.abort();
      setEvaluating(false);
      setEngineError(null);
      setEngineScore({
        cp: isCheckmate ? (turn === "w" ? -10000 : 10000) : 0,
        mate: isCheckmate ? 0 : null,
        depth: 0,
        bestMoveUci: null,
        pv: [],
      });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setEngineError(null);
    setEvaluating(true);
    setEngineScore(START_SCORE);

    const timer = window.setTimeout(async () => {
      try {
        const engine = getSharedStockfish();
        const info = await engine.init();
        if (controller.signal.aborted) return;
        setEngineInfo(info);

        const finalScore = await engine.evaluateFen(fen, {
          depth: 13,
          signal: controller.signal,
          onUpdate: (live) => {
            if (!controller.signal.aborted) {
              setEngineScore(live);
            }
          },
        });
        if (!controller.signal.aborted) {
          setEngineScore(finalScore);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : "Erro ao avaliar posição.";
        if (message !== "Análise cancelada.") {
          setEngineError(message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setEvaluating(false);
        }
      }
    }, 100);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fen, engineEnabled, isGameOver, isCheckmate, turn, retryToken]);

  const handleMove = useCallback(
    (from: string, to: string, promotion?: PieceSymbol): boolean => {
      try {
        const game = new Chess(fen);
        const move = game.move({ from, to, promotion: promotion ?? "q" });
        if (!move) return false;

        const nextFen = game.fen();
        const nextPly = history.length + 1;
        setFen(nextFen);
        setFenStack((prev) => [...prev, nextFen]);
        setHistory((prev) => [
          ...prev,
          {
            ply: nextPly,
            moveNumber: Math.floor((nextPly - 1) / 2) + 1,
            color: move.color,
            san: move.san,
            from: move.from,
            to: move.to,
          },
        ]);
        return true;
      } catch {
        return false;
      }
    },
    [fen, history.length]
  );

  const handleUndo = () => {
    if (fenStack.length <= 1) return;
    const nextStack = fenStack.slice(0, -1);
    setFenStack(nextStack);
    setFen(nextStack[nextStack.length - 1]);
    setHistory((prev) => prev.slice(0, -1));
  };

  const handleReset = () => {
    const startFen = new Chess().fen();
    setFen(startFen);
    setFenStack([startFen]);
    setHistory([]);
    setEngineScore(START_SCORE);
  };

  const handleThemeChange = async (id: BoardThemeId) => {
    setThemeId(id);
    if (profile && unlockedCosmetics.includes(`theme_${id}`)) {
      await updateLocalOrRemoteProfile({ selected_board_theme: id });
    }
  };

  const handleCopyFen = async () => {
    try {
      await navigator.clipboard.writeText(fen);
      setCopiedFen(true);
      window.setTimeout(() => setCopiedFen(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleRetryEngine = () => {
    getSharedStockfish().dispose(true);
    setEngineError(null);
    setRetryToken((t) => t + 1);
  };

  const lastMove = history.length > 0 ? history[history.length - 1] : null;
  const arrows: BoardArrow[] =
    engineEnabled &&
    engineScore.bestMoveUci &&
    engineScore.bestMoveUci.length >= 4 &&
    !isGameOver
      ? [
          {
            startSquare: engineScore.bestMoveUci.slice(0, 2),
            endSquare: engineScore.bestMoveUci.slice(2, 4),
            color: "#10b981",
          },
        ]
      : [];

  const bestSan = uciToSan(fen, engineScore.bestMoveUci);
  const showPendingCalc = evaluating && engineScore.depth === 0 && !isGameOver;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Tabuleiro Interativo
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Arraste ou clique nas peças, desenhe setas com o botão direito e acompanhe o Stockfish
            ao vivo.
          </p>
        </div>
        {engineInfo && engineEnabled && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Cpu className="h-3.5 w-3.5" />
            {engineInfo.mode === "multi-thread"
              ? "Multi-Thread"
              : engineInfo.mode === "single-thread"
                ? "Single-Thread Lite"
                : "ASM.js"}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-stretch gap-2">
            <div className="hidden sm:flex">
              <EvalBar score={engineScore} orientation={orientation} analyzing={evaluating} />
            </div>
            <div className="min-w-0 flex-1">
              <XequeBoard
                fen={fen}
                orientation={orientation}
                themeId={themeId}
                interactive={!isGameOver}
                onMove={handleMove}
                lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
                arrows={arrows}
                allowDrawingArrows
              />
            </div>
          </div>

          <div className="sm:hidden">
            <EvalBar score={engineScore} layout="horizontal" analyzing={evaluating} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#10141d] p-2.5">
            <span className="text-xs font-semibold text-slate-200">{gameStatus}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={fenStack.length <= 1}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Voltar
              </button>
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}
                aria-label="Girar tabuleiro"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-200 transition hover:bg-white/10"
              >
                <FlipVertical2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {/* Painel da Engine */}
          <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-white">
                Stockfish ao Vivo
                {evaluating && <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />}
              </h2>
              <button
                type="button"
                onClick={() => setEngineEnabled((v) => !v)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition",
                  engineEnabled
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-white/10 bg-white/5 text-slate-400"
                )}
              >
                {engineEnabled ? "Ligado" : "Desligado"}
              </button>
            </div>

            {engineError ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-950/25 p-3 text-xs text-red-200">
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {engineError}
                </span>
                <button
                  type="button"
                  onClick={handleRetryEngine}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/20"
                >
                  <RefreshCw className="h-3 w-3" />
                  Reiniciar engine
                </button>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-white/10 bg-[#090b10] p-2.5">
                  <p className="text-[10px] text-slate-400">Avaliação</p>
                  <p className="mt-0.5 font-mono text-base font-extrabold text-white">
                    {showPendingCalc ? "..." : formatEvalLabel(engineScore)}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#090b10] p-2.5">
                  <p className="text-[10px] text-slate-400">Melhor Lance</p>
                  <p className="mt-0.5 font-mono text-base font-extrabold text-emerald-300">
                    {showPendingCalc ? "..." : bestSan || "-"}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#090b10] p-2.5">
                  <p className="text-[10px] text-slate-400">Profundidade</p>
                  <p className="mt-0.5 font-mono text-base font-extrabold text-cyan-300">
                    {isGameOver ? "FIM" : `D${engineScore.depth}`}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Temas de Tabuleiro */}
          <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-white">
              <Palette className="h-4 w-4 text-emerald-400" />
              Tema do Tabuleiro
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => {
                const t = BOARD_THEMES[id];
                const active = id === themeId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleThemeChange(id)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-medium transition",
                      active
                        ? "border-emerald-400/60 bg-emerald-500/15 text-white"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10"
                    )}
                  >
                    <span className="flex h-5 w-5 shrink-0 overflow-hidden rounded border border-white/20">
                      <span className="h-full w-1/2" style={{ backgroundColor: t.lightSquare }} />
                      <span className="h-full w-1/2" style={{ backgroundColor: t.darkSquare }} />
                    </span>
                    <span className="truncate">{t.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* FEN */}
          <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="live-fen" className="text-xs font-bold text-white">
                FEN Atual
              </label>
              <button
                type="button"
                onClick={handleCopyFen}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:underline"
              >
                {copiedFen ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedFen ? "Copiado!" : "Copiar FEN"}
              </button>
            </div>
            <input
              id="live-fen"
              type="text"
              readOnly
              value={fen}
              className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-2 font-mono text-[11px] text-slate-300"
            />
          </div>

          {/* Histórico */}
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-bold text-white">Histórico de Lances</h2>
            <MoveList
              moves={history}
              currentPly={history.length}
              onSelectPly={(ply) => {
                if (ply >= 0 && ply < fenStack.length) {
                  setFen(fenStack[ply]);
                  setFenStack((prev) => prev.slice(0, ply + 1));
                  setHistory((prev) => prev.slice(0, ply));
                }
              }}
              className="max-h-[260px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
