"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type PieceSymbol } from "chess.js";
import {
  Bot,
  Coins,
  Loader2,
  MessageSquare,
  RotateCcw,
  Swords,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { MoveList } from "@/components/chess/MoveList";
import { XequeBoard } from "@/components/chess/XequeBoard";
import { BOT_ROSTER, pickRandomLine, type BotDefinition } from "@/data/bots";
import { playChessSound, type SoundPackId } from "@/lib/audio/chessSounds";
import { getSharedStockfish } from "@/lib/chess/stockfishClient";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  sender: "bot" | "system";
  text: string;
}

export function BotsArena() {
  const { profile, awardReward } = useAuth();
  const [selectedBot, setSelectedBot] = useState<BotDefinition>(BOT_ROSTER[0]);
  const [playerColor, setPlayerColor] = useState<"w" | "b">("w");
  const [soundOn, setSoundOn] = useState(true);

  const [fen, setFen] = useState(() => new Chess().fen());
  const [history, setHistory] = useState<
    Array<{ ply: number; moveNumber: number; color: "w" | "b"; san: string; from: string; to: string }>
  >([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [statusText, setStatusText] = useState("Partida iniciada! Faça seu lance.");
  const [gameEnded, setGameEnded] = useState(false);
  const [chat, setChat] = useState<ChatMessage[]>([
    {
      id: "init",
      sender: "bot",
      text: pickRandomLine(BOT_ROSTER[0].lines.greeting),
    },
  ]);

  const abortRef = useRef<AbortController | null>(null);
  const gameSessionRef = useRef(0);
  const soundPack = ((profile?.selected_sound_pack as SoundPackId) || "classic");

  const playSound = useCallback(
    (ev: Parameters<typeof playChessSound>[0]) => {
      if (soundOn) playChessSound(ev, soundPack);
    },
    [soundOn, soundPack]
  );

  const pushChat = useCallback((text: string, sender: "bot" | "system" = "bot") => {
    setChat((prev) => [...prev.slice(-14), { id: crypto.randomUUID(), sender, text }]);
  }, []);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const startNewGame = useCallback(
    (bot: BotDefinition, colorChoice: "w" | "b" | "random") => {
      abortRef.current?.abort();
      gameSessionRef.current++;
      const resolvedColor: "w" | "b" =
        colorChoice === "random" ? (Math.random() < 0.5 ? "w" : "b") : colorChoice;

      setSelectedBot(bot);
      setPlayerColor(resolvedColor);
      setFen(new Chess().fen());
      setHistory([]);
      setLastMove(null);
      setThinking(false);
      setGameEnded(false);
      setStatusText(
        resolvedColor === "w" ? "Sua vez! Você joga de Brancas." : `${bot.name} está pensando...`
      );
      setChat([{ id: crypto.randomUUID(), sender: "bot", text: pickRandomLine(bot.lines.greeting) }]);
    },
    []
  );

  const finishGameIfOver = useCallback(
    (game: Chess, bot: BotDefinition, pColor: "w" | "b") => {
      if (!game.isGameOver()) return false;
      setGameEnded(true);
      if (game.isCheckmate()) {
        const winner: "w" | "b" = game.turn() === "w" ? "b" : "w";
        if (winner === pColor) {
          setStatusText(`Xeque-mate! Você derrotou ${bot.name}! (+${bot.coinReward} moedas)`);
          pushChat(pickRandomLine(bot.lines.botLose));
          playSound("victory");
          void awardReward(bot.coinReward, bot.xpReward);
        } else {
          setStatusText(`${bot.name} deu xeque-mate! (+10 XP de treino)`);
          pushChat(pickRandomLine(bot.lines.botWin));
          playSound("defeat");
          void awardReward(0, 10);
        }
      } else {
        setStatusText("Empate! (+10 moedas, +15 XP)");
        pushChat(pickRandomLine(bot.lines.draw));
        void awardReward(10, 15);
      }
      return true;
    },
    [awardReward, pushChat, playSound]
  );

  // Turno do Bot
  useEffect(() => {
    if (gameEnded || chess.isGameOver() || chess.turn() === playerColor) return;

    const mySession = gameSessionRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setThinking(true);
    setStatusText(`${selectedBot.name} está pensando...`);

    const timer = window.setTimeout(async () => {
      try {
        const g = new Chess(fen);
        const legal = g.moves({ verbose: true });
        if (legal.length === 0) return;

        let chosen: { from: string; to: string; promotion?: string } | null = null;

        // Personalidade: erro humano ou agressividade estilizada
        if (Math.random() < selectedBot.blunderChance) {
          const rnd = legal[Math.floor(Math.random() * legal.length)];
          chosen = { from: rnd.from, to: rnd.to, promotion: rnd.promotion };
        } else if (selectedBot.style === "aggressive" && Math.random() < 0.3) {
          const forcing = legal.filter((m) => m.captured || m.san.includes("+") || m.san.includes("#"));
          if (forcing.length > 0) {
            const pick = forcing[Math.floor(Math.random() * forcing.length)];
            chosen = { from: pick.from, to: pick.to, promotion: pick.promotion };
          }
        }

        if (!chosen) {
          const engine = getSharedStockfish();
          const score = await engine.evaluateFen(fen, {
            depth: selectedBot.depth,
            signal: controller.signal,
          });
          if (controller.signal.aborted || mySession !== gameSessionRef.current) return;
          if (score.bestMoveUci && score.bestMoveUci.length >= 4) {
            chosen = {
              from: score.bestMoveUci.slice(0, 2),
              to: score.bestMoveUci.slice(2, 4),
              promotion: score.bestMoveUci[4] || undefined,
            };
          } else {
            const rnd = legal[Math.floor(Math.random() * legal.length)];
            chosen = { from: rnd.from, to: rnd.to, promotion: rnd.promotion };
          }
        }

        if (controller.signal.aborted || mySession !== gameSessionRef.current) return;
        const move = g.move({
          from: chosen.from,
          to: chosen.to,
          promotion: (chosen.promotion as PieceSymbol) || "q",
        });
        if (!move) return;

        setFen(g.fen());
        setLastMove({ from: move.from, to: move.to });
        setHistory((prev) => [
          ...prev,
          {
            ply: prev.length + 1,
            moveNumber: Math.floor(prev.length / 2) + 1,
            color: move.color,
            san: move.san,
            from: move.from,
            to: move.to,
          },
        ]);

        if (g.inCheck()) playSound("check");
        else if (move.captured) {
          playSound("capture");
          if (Math.random() < 0.75) pushChat(pickRandomLine(selectedBot.lines.botCapture));
        } else {
          playSound("move");
        }

        if (!finishGameIfOver(g, selectedBot, playerColor)) {
          setStatusText("Sua vez!");
        }
      } catch {
        // Silencia aborto ao reiniciar ou trocar de bot
      } finally {
        if (!controller.signal.aborted && mySession === gameSessionRef.current) {
          setThinking(false);
        }
      }
    }, 450);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fen, playerColor, selectedBot, gameEnded, chess, finishGameIfOver, playSound, pushChat]);

  const handlePlayerMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    if (gameEnded || thinking || chess.turn() !== playerColor) return false;
    try {
      const g = new Chess(fen);
      const move = g.move({ from, to, promotion: promotion ?? "q" });
      if (!move) return false;

      setFen(g.fen());
      setLastMove({ from, to });
      setHistory((prev) => [
        ...prev,
        {
          ply: prev.length + 1,
          moveNumber: Math.floor(prev.length / 2) + 1,
          color: move.color,
          san: move.san,
          from: move.from,
          to: move.to,
        },
      ]);

      if (g.inCheck()) {
        playSound("check");
        pushChat(pickRandomLine(selectedBot.lines.playerCheck));
      } else if (move.captured) {
        playSound("capture");
        if (Math.random() < 0.45) pushChat(pickRandomLine(selectedBot.lines.playerGood));
      } else {
        playSound("move");
      }

      finishGameIfOver(g, selectedBot, playerColor);
      return true;
    } catch {
      return false;
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Bot className="h-3.5 w-3.5" />
            Stockfish 19 Client-Side
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Arena de Bots com Personalidades
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Escolha seu oponente e ganhe moedas e XP vencendo partidas contra personalidades
            únicas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSoundOn((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
        >
          {soundOn ? <Volume2 className="h-4 w-4 text-emerald-400" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
          {soundOn ? "Som ligado" : "Som mudo"}
        </button>
      </div>

      {/* Seletor de Bots */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {BOT_ROSTER.map((bot) => {
          const active = selectedBot.id === bot.id;
          return (
            <button
              key={bot.id}
              type="button"
              onClick={() => startNewGame(bot, playerColor)}
              className={cn(
                "flex flex-col items-start gap-2 rounded-2xl border bg-gradient-to-br p-4 text-left transition",
                bot.accentClass,
                active ? "ring-2 ring-emerald-400" : "opacity-85 hover:opacity-100"
              )}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-2xl" aria-hidden="true">
                  {bot.avatarEmoji}
                </span>
                <span className={cn("rounded-full px-2 py-0.5 font-mono text-[11px] font-bold", bot.badgeClass)}>
                  {bot.ratingLabel}
                </span>
              </div>
              <div>
                <p className="text-sm font-extrabold text-white">{bot.name}</p>
                <p className="text-[11px] font-medium text-slate-300">{bot.title}</p>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">{bot.description}</p>
              <span className="mt-auto inline-flex items-center gap-1 text-[11px] font-semibold text-yellow-200">
                <Coins className="h-3 w-3" />+{bot.coinReward} moedas ao vencer
              </span>
            </button>
          );
        })}
      </div>

      {/* Arena */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,540px)_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#10141d] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-white">
              <span className="text-lg">{selectedBot.avatarEmoji}</span>
              <span>{selectedBot.name}</span>
              <span className="font-mono text-[11px] font-normal text-slate-400">
                ({selectedBot.ratingLabel})
              </span>
            </div>
            {thinking && (
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Pensando...
              </span>
            )}
          </div>

          <XequeBoard
            fen={fen}
            orientation={playerColor === "b" ? "black" : "white"}
            themeId={profile?.selected_board_theme}
            interactive={!gameEnded && !thinking && chess.turn() === playerColor}
            onMove={handlePlayerMove}
            lastMove={lastMove}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#10141d] p-2.5 text-xs">
            <span className="font-semibold text-slate-200">{statusText}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => startNewGame(selectedBot, "w")}
                className={cn(
                  "rounded-lg border px-2 py-1 text-[11px] font-bold",
                  playerColor === "w"
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                    : "border-white/10 text-slate-400"
                )}
              >
                Brancas
              </button>
              <button
                type="button"
                onClick={() => startNewGame(selectedBot, "b")}
                className={cn(
                  "rounded-lg border px-2 py-1 text-[11px] font-bold",
                  playerColor === "b"
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                    : "border-white/10 text-slate-400"
                )}
              >
                Pretas
              </button>
              <button
                type="button"
                onClick={() => startNewGame(selectedBot, "random")}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
              >
                <RotateCcw className="h-3 w-3" />
                Nova
              </button>
            </div>
          </div>
        </div>

        {/* Chat do Bot + Lances */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col rounded-2xl border border-white/10 bg-[#10141d] p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <MessageSquare className="h-4 w-4 text-emerald-400" />
              Chat de {selectedBot.name}
            </div>
            <div className="flex max-h-60 flex-col gap-2 overflow-y-auto pr-1">
              {chat.map((msg) => (
                <div
                  key={msg.id}
                  className="flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#090b10] p-3 text-xs text-slate-200"
                >
                  <span className="text-lg leading-none">{selectedBot.avatarEmoji}</span>
                  <span>{msg.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
              <Swords className="h-4 w-4 text-emerald-400" />
              Lances da Partida
            </h2>
            <MoveList
              moves={history}
              currentPly={history.length}
              onSelectPly={() => {}}
              className="max-h-[260px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
