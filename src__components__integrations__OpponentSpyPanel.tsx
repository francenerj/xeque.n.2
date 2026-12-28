"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Eye,
  Loader2,
  Microscope,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { fetchBothPlatforms } from "@/lib/integrations/chessPlatforms";
import { setPendingAnalysis } from "@/lib/integrations/handoff";
import { buildOpponentScoutReport } from "@/lib/integrations/stats";
import { cn } from "@/lib/utils";
import type {
  NormalizedExternalGame,
  OpeningStat,
  OpponentScoutReport,
} from "@/types/integrations";

function OpeningPrepList({
  title,
  emptyText,
  openings,
  accent,
}: {
  title: string;
  emptyText: string;
  openings: OpeningStat[];
  accent: "white" | "black";
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
      <div className="mb-3 flex items-center gap-2">
        <span
          className={cn(
            "h-3.5 w-3.5 rounded-sm border border-white/30",
            accent === "white" ? "bg-slate-100" : "bg-slate-800"
          )}
        />
        <h3 className="text-sm font-bold text-white">{title}</h3>
      </div>

      {openings.length === 0 ? (
        <p className="text-xs text-slate-500">{emptyText}</p>
      ) : (
        <div className="space-y-3">
          {openings.map((o) => (
            <div key={o.name} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold text-slate-100">
                  {o.name}
                  {o.eco && (
                    <span className="ml-1.5 font-mono text-[10px] text-slate-400">{o.eco}</span>
                  )}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-slate-300">
                  <strong className="text-cyan-300">{o.choicePercent}% escolha</strong> •{" "}
                  <span
                    className={
                      o.winRate >= 55
                        ? "text-emerald-300"
                        : o.winRate >= 40
                          ? "text-amber-300"
                          : "text-red-300"
                    }
                  >
                    {o.winRate}% vit.
                  </span>
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-cyan-400"
                  style={{ width: `${Math.max(4, o.choicePercent)}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500">
                {o.games} {o.games === 1 ? "jogo" : "jogos"} ({o.wins}V / {o.draws}E / {o.losses}D)
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OpponentSpyPanel() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [platform, setPlatform] = useState<"both" | "lichess" | "chesscom">("both");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<OpponentScoutReport | null>(null);
  const [lastLoss, setLastLoss] = useState<NormalizedExternalGame | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const handleScout = async (
    e: React.FormEvent,
    presetNick?: string,
    overridePlatform?: "both" | "lichess" | "chesscom"
  ) => {
    e.preventDefault();
    const target = (presetNick ?? username).trim();
    const targetPlatform = overridePlatform ?? platform;
    if (!target) return;
    if (presetNick) setUsername(presetNick);
    if (overridePlatform) setPlatform(overridePlatform);

    setLoading(true);
    setReport(null);
    setLastLoss(null);
    setWarnings([]);

    try {
      const { games, results } = await fetchBothPlatforms({
        lichessUsername: targetPlatform === "both" || targetPlatform === "lichess" ? target : null,
        chesscomUsername: targetPlatform === "both" || targetPlatform === "chesscom" ? target : null,
        maxPerPlatform: 40,
      });

      const errs = results.filter((r) => r.error).map((r) => r.error!);
      setWarnings(errs);

      if (games.length > 0) {
        setReport(buildOpponentScoutReport(target, games));
        setLastLoss(games.find((g) => g.outcome === "loss") ?? null);
      } else if (errs.length === 0) {
        setWarnings([`Nenhuma partida pública recente encontrada para "${target}".`]);
      }
    } finally {
      setLoading(false);
    }
  };

  const analyzeLastLoss = () => {
    if (!lastLoss) return;
    setPendingAnalysis({
      pgn: lastLoss.pgn,
      source: lastLoss.source,
      externalGameId: lastLoss.externalGameId,
      userColor: lastLoss.userColor,
    });
    router.push("/analyze");
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Formulário de busca */}
      <form
        onSubmit={handleScout}
        className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-cyan-950/30 via-[#10141d] to-[#10141d] p-5"
      >
        <div className="mb-3 flex items-center gap-2">
          <Eye className="h-5 w-5 text-cyan-300" />
          <div>
            <h2 className="text-base font-bold text-white">
              Espião de Adversários (Modo Preparação)
            </h2>
            <p className="text-xs text-slate-400">
              Descubra as aberturas favoritas, porcentagens de escolha e tendências de qualquer
              rival público.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px_auto]">
          <div>
            <label htmlFor="spy-nick" className="sr-only">
              Nick do adversário
            </label>
            <input
              id="spy-nick"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Digite o nick do adversário (ex.: Hikaru)"
              className="w-full rounded-xl border border-white/15 bg-[#090b10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600"
            />
          </div>

          <div>
            <label htmlFor="spy-platform" className="sr-only">
              Plataforma
            </label>
            <select
              id="spy-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as "both" | "lichess" | "chesscom")}
              className="w-full rounded-xl border border-white/15 bg-[#090b10] px-3 py-2.5 text-sm text-white"
            >
              <option value="both">Lichess + Chess.com</option>
              <option value="chesscom">Somente Chess.com</option>
              <option value="lichess">Somente Lichess</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading || !username.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-extrabold text-[#04242b] transition hover:bg-cyan-300 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Espionar
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span>Testar rápido:</span>
          {["Hikaru", "MagnusCarlsen", "DrNykterstein"].map((nick) => (
            <button
              key={nick}
              type="button"
              onClick={(e) => {
                const p = nick === "DrNykterstein" ? "lichess" : "chesscom";
                void handleScout(e, nick, p);
              }}
              className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-slate-200 transition hover:bg-white/15"
            >
              {nick}
            </button>
          ))}
        </div>
      </form>

      {warnings.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">
          {warnings.map((w, i) => (
            <p key={i} className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {w}
            </p>
          ))}
        </div>
      )}

      {report && (
        <div className="flex flex-col gap-4">
          {/* KPIs do oponente */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-[#10141d] p-4">
              <p className="text-[11px] text-slate-400">Alvo analisado</p>
              <p className="mt-1 truncate text-lg font-extrabold text-white">{report.username}</p>
              <p className="text-[11px] text-slate-500">{report.totalGames} partidas recentes</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#10141d] p-4">
              <p className="text-[11px] text-slate-400">Taxa de Vitória</p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-emerald-300">
                {report.overallWinRate}%
              </p>
              <p className="text-[11px] text-slate-500">
                {report.wins}V / {report.draws}E / {report.losses}D
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#10141d] p-4">
              <p className="text-[11px] text-slate-400">Derrotas Rápidas (≤20 lances)</p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-amber-300">
                {report.quickLossCount}
              </p>
              <p className="text-[11px] text-slate-500">{report.quickLossRate}% das derrotas</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#10141d] p-4">
              <p className="text-[11px] text-slate-400">Derrotas no Tempo</p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-red-300">
                {report.timeoutLossCount}
              </p>
              <p className="text-[11px] text-slate-500">
                Ritmo favorito: {report.favoriteSpeed?.label ?? "-"}
              </p>
            </div>
          </div>

          {/* Insights */}
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-950/20 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-200">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                Dossiê de Preparação
              </h3>
              {lastLoss && (
                <button
                  type="button"
                  onClick={analyzeLastLoss}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-[#052e1c] transition hover:bg-emerald-400"
                >
                  <Microscope className="h-3.5 w-3.5" />
                  Estudar última derrota dele
                </button>
              )}
            </div>
            <ul className="space-y-1.5 text-xs text-slate-200 sm:text-sm">
              {report.insights.map((line, i) => (
                <li key={i} className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Aberturas de Brancas e Pretas */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <OpeningPrepList
              title="Mais jogadas de Brancas"
              emptyText="Poucas partidas de Brancas nesta amostra."
              openings={report.whiteTopOpenings}
              accent="white"
            />
            <OpeningPrepList
              title="Mais jogadas de Pretas"
              emptyText="Poucas partidas de Pretas nesta amostra."
              openings={report.blackTopOpenings}
              accent="black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
