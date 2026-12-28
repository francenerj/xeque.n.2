"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Microscope, Swords } from "lucide-react";
import { setPendingAnalysis } from "@/lib/integrations/handoff";
import { formatRelativeTimePT } from "@/lib/integrations/stats";
import { cn } from "@/lib/utils";
import type { ChessPlatform, GameOutcome, NormalizedExternalGame } from "@/types/integrations";

interface RaioXPanelProps {
  games: NormalizedExternalGame[];
  loading: boolean;
}

const SPEED_LABEL: Record<string, string> = {
  bullet: "Bullet",
  blitz: "Blitz",
  rapid: "Rápida",
  classical: "Clássica",
  daily: "Diária",
  other: "Outro",
};

export function RaioXPanel({ games, loading }: RaioXPanelProps) {
  const router = useRouter();
  const [platformFilter, setPlatformFilter] = useState<"all" | ChessPlatform>("all");
  const [outcomeFilter, setOutcomeFilter] = useState<"all" | GameOutcome>("all");

  const filtered = useMemo(() => {
    return games.filter((g) => {
      if (platformFilter !== "all" && g.source !== platformFilter) return false;
      if (outcomeFilter !== "all" && g.outcome !== outcomeFilter) return false;
      return true;
    });
  }, [games, platformFilter, outcomeFilter]);

  const handleAnalyzeGame = (game: NormalizedExternalGame) => {
    setPendingAnalysis({
      pgn: game.pgn,
      source: game.source,
      externalGameId: game.externalGameId,
      userColor: game.userColor,
      title: `${game.whitePlayer} vs ${game.blackPlayer}`,
    });
    router.push("/analyze");
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl border border-white/10 bg-white/5" />
        ))}
      </div>
    );
  }

  if (games.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-[#10141d] p-10 text-center">
        <Swords className="mx-auto mb-3 h-8 w-8 text-slate-500" />
        <h3 className="text-base font-bold text-white">Nenhuma partida carregada ainda</h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
          Informe seu nick do Lichess e/ou Chess.com acima e clique em{" "}
          <strong className="text-emerald-300">Sincronizar</strong>. Os dados são buscados direto
          do seu navegador, sem custo de servidor.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "lichess", "chesscom"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatformFilter(p)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition",
                platformFilter === p
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                  : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
              )}
            >
              {p === "all" ? `Todas (${games.length})` : p === "lichess" ? "Lichess" : "Chess.com"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "all", label: "Todos resultados" },
              { key: "win", label: "Vitórias" },
              { key: "loss", label: "Derrotas" },
              { key: "draw", label: "Empates" },
            ] as const
          ).map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => setOutcomeFilter(o.key)}
              className={cn(
                "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition",
                outcomeFilter === o.key
                  ? "border-white/30 bg-white/15 text-white"
                  : "border-white/10 bg-transparent text-slate-400 hover:text-white"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de partidas */}
      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/10 bg-[#10141d]">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            Nenhuma partida corresponde aos filtros selecionados.
          </div>
        ) : (
          filtered.map((game) => (
            <div
              key={game.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-white/[0.03]"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {/* Indicador resultado */}
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold",
                    game.outcome === "win"
                      ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                      : game.outcome === "loss"
                        ? "bg-red-500/20 text-red-300 ring-1 ring-red-500/40"
                        : "bg-slate-500/20 text-slate-300 ring-1 ring-slate-500/30"
                  )}
                  title={
                    game.outcome === "win"
                      ? "Vitória"
                      : game.outcome === "loss"
                        ? "Derrota"
                        : "Empate"
                  }
                >
                  {game.outcome === "win" ? "V" : game.outcome === "loss" ? "D" : "E"}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                        game.source === "lichess"
                          ? "bg-slate-200 text-slate-900"
                          : "bg-emerald-600/30 text-emerald-200 ring-1 ring-emerald-500/30"
                      )}
                    >
                      {game.source === "lichess" ? "Lichess" : "Chess.com"}
                    </span>
                    <span className="truncate text-sm font-bold text-white">
                      {game.whitePlayer}
                      {game.whiteRating ? (
                        <span className="ml-1 font-mono text-xs font-normal text-slate-400">
                          ({game.whiteRating})
                        </span>
                      ) : null}{" "}
                      <span className="font-normal text-slate-500">vs</span> {game.blackPlayer}
                      {game.blackRating ? (
                        <span className="ml-1 font-mono text-xs font-normal text-slate-400">
                          ({game.blackRating})
                        </span>
                      ) : null}
                    </span>
                  </div>

                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                    <span className="font-medium text-slate-300">
                      {game.eco ? `${game.eco} • ` : ""}
                      {game.openingName}
                    </span>
                    <span>•</span>
                    <span>
                      {SPEED_LABEL[game.speed] ?? game.speed} ({game.timeControl})
                    </span>
                    <span>•</span>
                    <span>Você: {game.userColor === "w" ? "Brancas" : "Pretas"}</span>
                    <span>•</span>
                    <span>{formatRelativeTimePT(game.playedAt)}</span>
                    {game.platformAccuracy !== null && (
                      <>
                        <span>•</span>
                        <span className="font-mono text-cyan-300">
                          {game.platformAccuracy.toFixed(1)}% prec.
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {game.url && (
                  <a
                    href={game.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Abrir partida original"
                    aria-label="Abrir partida original em nova aba"
                    className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleAnalyzeGame(game)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-[#052e1c] transition hover:bg-emerald-400"
                >
                  <Microscope className="h-3.5 w-3.5" />
                  Analisar
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
