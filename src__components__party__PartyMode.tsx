"use client";

import { useEffect, useMemo, useState } from "react";
import { Chess, type PieceSymbol } from "chess.js";
import {
  CloudFog,
  Crown,
  Eye,
  Gamepad2,
  Mountain,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { MoveList } from "@/components/chess/MoveList";
import { XequeBoard } from "@/components/chess/XequeBoard";
import { playChessSound, type SoundPackId } from "@/lib/audio/chessSounds";
import {
  computeVisibleSquares,
  generateChess960Position,
  HILL_SQUARES,
} from "@/lib/chess/chess960";
import { cn } from "@/lib/utils";

type VariantKey = "chess960" | "fog" | "koth";

const ALL_SQUARES: string[] = [];
for (const rank of ["8", "7", "6", "5", "4", "3", "2", "1"]) {
  for (const file of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
    ALL_SQUARES.push(`${file}${rank}`);
  }
}

export function PartyMode() {
  const { profile, awardReward } = useAuth();
  const [variant, setVariant] = useState<VariantKey>("chess960");
  // Inicia determinístico (posição clássica #518) para evitar hydration mismatch SSR/CSR
  const [pos960, setPos960] = useState<{ fen: string; backRank: string; id: number }>(() => ({
    fen: new Chess().fen(),
    backRank: "RNBQKBNR",
    id: 518,
  }));
  const [fen, setFen] = useState(() => new Chess().fen());

  useEffect(() => {
    const p = generateChess960Position();
    setPos960(p);
    setFen(p.fen);
  }, []);
  const [history, setHistory] = useState<
    Array<{ ply: number; moveNumber: number; color: "w" | "b"; san: string; from: string; to: string }>
  >([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [winnerText, setWinnerText] = useState<string | null>(null);
  const [privacyShield, setPrivacyShield] = useState(false);

  const soundPack = (profile?.selected_sound_pack as SoundPackId) || "classic";

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const turn = chess.turn();

  const startVariant = (next: VariantKey) => {
    setVariant(next);
    setHistory([]);
    setLastMove(null);
    setWinnerText(null);
    setPrivacyShield(false);
    if (next === "chess960") {
      const p = generateChess960Position();
      setPos960(p);
      setFen(p.fen);
    } else {
      setFen(new Chess().fen());
    }
  };

  // Overlay de névoa (Neblina) ou casas douradas (Rei da Colina)
  const highlightSquares = useMemo(() => {
    const map: Record<string, React.CSSProperties> = {};
    if (variant === "koth") {
      for (const sq of HILL_SQUARES) {
        map[sq] = {
          backgroundColor: "rgba(245, 158, 11, 0.32)",
          boxShadow: "inset 0 0 0 2px rgba(251, 191, 36, 0.85)",
        };
      }
      return map;
    }

    if (variant === "fog" && !winnerText) {
      const visible = computeVisibleSquares(fen, turn);
      for (const sq of ALL_SQUARES) {
        if (!visible.has(sq)) {
          map[sq] = {
            backgroundColor: "#0c1018",
            backgroundImage:
              "radial-gradient(circle at 30% 30%, rgba(148,163,184,0.16), rgba(12,16,24,0.96) 72%)",
          };
        }
      }
    }
    return map;
  }, [variant, fen, turn, winnerText]);

  // Para o modo Neblina, oculta peças inimigas nas casas fora de visão (usando FEN mascarada!)
  const renderedFen = useMemo(() => {
    if (variant !== "fog" || winnerText) return fen;
    try {
      const visible = computeVisibleSquares(fen, turn);
      const g = new Chess(fen);
      const board = g.board();
      const rows: string[] = [];

      for (const row of board) {
        let empty = 0;
        let line = "";
        for (const piece of row) {
          if (!piece) {
            empty++;
            continue;
          }
          const isVisible = piece.color === turn || visible.has(piece.square);
          if (!isVisible) {
            empty++;
            continue;
          }
          if (empty > 0) {
            line += String(empty);
            empty = 0;
          }
          line += piece.color === "w" ? piece.type.toUpperCase() : piece.type;
        }
        if (empty > 0) line += String(empty);
        rows.push(line);
      }
      const parts = fen.split(" ");
      parts[0] = rows.join("/");
      return parts.join(" ");
    } catch {
      return fen;
    }
  }, [variant, fen, turn, winnerText]);

  const handleMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    if (winnerText) return false;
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

      if (move.captured) playChessSound("capture", soundPack);
      else if (g.inCheck()) playChessSound("check", soundPack);
      else playChessSound("move", soundPack);

      // Condição de vitória do Rei da Colina
      if (variant === "koth" && move.piece === "k" && HILL_SQUARES.has(move.to)) {
        playChessSound("victory", soundPack);
        setWinnerText(
          `Coroa conquistada! ${move.color === "w" ? "Brancas" : "Pretas"} alcançaram a colina (${move.to})!`
        );
        void awardReward(15, 20);
        return true;
      }

      if (g.isCheckmate()) {
        playChessSound("victory", soundPack);
        setWinnerText(
          `Xeque-mate! ${move.color === "w" ? "Brancas" : "Pretas"} venceram!`
        );
        void awardReward(15, 20);
        return true;
      }

      if (g.isDraw()) {
        setWinnerText("Empate! (+5 moedas)");
        void awardReward(5, 10);
        return true;
      }

      if (variant === "fog") {
        setPrivacyShield(true);
      }

      return true;
    } catch {
      return false;
    }
  };

  const variants: Array<{
    key: VariantKey;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: "chess960",
      label: "Xadrez 960",
      desc: "Fischer Random: peças embaralhadas de forma simétrica.",
      icon: Shuffle,
    },
    {
      key: "fog",
      label: "Xadrez Neblina",
      desc: "Fog of War: veja apenas as casas alcançadas pelas suas peças.",
      icon: CloudFog,
    },
    {
      key: "koth",
      label: "Rei da Colina",
      desc: "Vença levando seu Rei até d4, e4, d5 ou e5 (destaque dourado).",
      icon: Mountain,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
          <Gamepad2 className="h-3.5 w-3.5" />
          Passa-e-Joga no mesmo dispositivo
        </span>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Modo Party (Variantes)
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Divirta-se com amigos no celular ou computador jogando as variantes mais caóticas do
          xadrez.
        </p>
      </div>

      {/* Seletor */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {variants.map((v) => {
          const Icon = v.icon;
          const active = variant === v.key;
          return (
            <button
              key={v.key}
              type="button"
              onClick={() => startVariant(v.key)}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition",
                active
                  ? "border-amber-400/60 bg-amber-500/15 text-white"
                  : "border-white/10 bg-[#10141d] text-slate-300 hover:bg-white/5"
              )}
            >
              <div className="flex items-center gap-2">
                <Icon className={cn("h-4 w-4", active ? "text-amber-300" : "text-slate-400")} />
                <span className="text-sm font-bold">{v.label}</span>
              </div>
              <span className="text-xs text-slate-400">{v.desc}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,540px)_1fr]">
        <div className="relative flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#10141d] px-3.5 py-2.5 text-xs">
            <span className="font-bold text-white">
              {variant === "chess960"
                ? `Xadrez 960 #${pos960.id}`
                : variant === "fog"
                  ? "Neblina (Fog of War)"
                  : "Rei da Colina"}
            </span>
            <span className="font-semibold text-emerald-300">
              {winnerText ? "Partida encerrada" : `Vez das ${turn === "w" ? "Brancas" : "Pretas"}`}
            </span>
          </div>

          <div className="relative">
            <XequeBoard
              fen={renderedFen}
              orientation={variant === "fog" && turn === "b" ? "black" : "white"}
              themeId={profile?.selected_board_theme}
              interactive={!winnerText && !privacyShield}
              onMove={handleMove}
              lastMove={variant === "fog" ? null : lastMove}
              highlightSquares={highlightSquares}
              allowDrawingArrows
            />

            {privacyShield && variant === "fog" && !winnerText && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 rounded-xl bg-[#090b10]/95 p-6 text-center backdrop-blur-md">
                <CloudFog className="h-10 w-10 text-cyan-300" />
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    Passe o dispositivo para as {turn === "w" ? "Brancas" : "Pretas"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    A neblina protege a visão secreta do outro jogador.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrivacyShield(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-[#052e1c] hover:bg-emerald-400"
                >
                  <Eye className="h-4 w-4" />
                  Revelar visão das {turn === "w" ? "Brancas" : "Pretas"}
                </button>
              </div>
            )}
          </div>

          {winnerText && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 p-3 text-xs font-bold text-emerald-200">
              <Crown className="h-4 w-4 text-amber-300" />
              {winnerText}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => startVariant(variant)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
            >
              <RotateCcw className="h-4 w-4" />
              {variant === "chess960" ? "Sortear nova posição 960" : "Reiniciar partida"}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4 text-xs text-slate-300">
            <h2 className="mb-1.5 text-sm font-bold text-white">Regras Rápidas</h2>
            {variant === "chess960" && (
              <p>
                As peças da última fileira são sorteadas (bispos em cores opostas e rei entre as
                torres). Fileira atual:{" "}
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-emerald-300">
                  {pos960.backRank}
                </code>
                .
              </p>
            )}
            {variant === "fog" && (
              <p>
                Cada jogador só enxerga casas ocupadas pelas próprias peças ou alcançadas pelos
                seus movimentos legais. Após cada lance, uma tela de privacidade protege o turno do
                outro jogador.
              </p>
            )}
            {variant === "koth" && (
              <p>
                Além do xeque-mate tradicional, vence instantaneamente quem levar o próprio Rei para
                uma das 4 casas douradas do centro (<code className="font-mono">d4, e4, d5, e5</code>
                ).
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-bold text-white">Lances</h2>
            <MoveList
              moves={history}
              currentPly={history.length}
              onSelectPly={() => {}}
              className="max-h-[300px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
