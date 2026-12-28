"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Eye,
  Link2,
  Loader2,
  Puzzle,
  RefreshCw,
  Swords,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { OpponentSpyPanel } from "@/components/integrations/OpponentSpyPanel";
import { PersonalPuzzlesPanel } from "@/components/integrations/PersonalPuzzlesPanel";
import { RadarPanel } from "@/components/integrations/RadarPanel";
import { RaioXPanel } from "@/components/integrations/RaioXPanel";
import { fetchBothPlatforms } from "@/lib/integrations/chessPlatforms";
import { cn } from "@/lib/utils";
import type { NormalizedExternalGame } from "@/types/integrations";

type TabKey = "raiox" | "puzzles" | "radar" | "spy";

export function IntegrationsHub() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as TabKey | null) ?? "raiox";
  const validInitial: TabKey = ["raiox", "puzzles", "radar", "spy"].includes(initialTab)
    ? initialTab
    : "raiox";

  const { profile, personalPuzzles, updateLocalOrRemoteProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>(validInitial);

  const [lichessNick, setLichessNick] = useState(profile?.lichess_username ?? "");
  const [chesscomNick, setChesscomNick] = useState(profile?.chesscom_username ?? "");
  const [games, setGames] = useState<NormalizedExternalGame[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [syncInfo, setSyncInfo] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.lichess_username && !lichessNick) setLichessNick(profile.lichess_username);
    if (profile?.chesscom_username && !chesscomNick) setChesscomNick(profile.chesscom_username);
  }, [profile?.lichess_username, profile?.chesscom_username]);

  const handleSync = useCallback(
    async (
      forceRefresh = false,
      overrideLichess?: string,
      overrideChesscom?: string
    ) => {
      const lNick = (overrideLichess ?? lichessNick).trim();
      const cNick = (overrideChesscom ?? chesscomNick).trim();
      if (!lNick && !cNick) {
        setWarnings(["Informe pelo menos um nick (Lichess ou Chess.com) para sincronizar."]);
        return;
      }

      setSyncing(true);
      setWarnings([]);
      setSyncInfo(null);

      try {
        if (profile) {
          await updateLocalOrRemoteProfile({
            lichess_username: lNick || null,
            chesscom_username: cNick || null,
          });
        }

        const { games: fetched, results } = await fetchBothPlatforms({
          lichessUsername: lNick || null,
          chesscomUsername: cNick || null,
          maxPerPlatform: 25,
          forceRefresh,
        });

        setGames(fetched);
        const errs = results.filter((r) => r.error).map((r) => r.error!);
        setWarnings(errs);

        const parts = results
          .filter((r) => !r.error)
          .map(
            (r) =>
              `${r.platform === "lichess" ? "Lichess" : "Chess.com"}: ${r.games.length} partidas${
                r.cached ? " (cache)" : ""
              }`
          );
        if (parts.length > 0) {
          setSyncInfo(`Sincronizado direto do navegador — ${parts.join(" • ")}`);
        }
      } finally {
        setSyncing(false);
      }
    },
    [lichessNick, chesscomNick, profile, updateLocalOrRemoteProfile]
  );

  const tabs: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { key: "raiox", label: "Raio-X", icon: Swords, badge: games.length || undefined },
    {
      key: "puzzles",
      label: "Meus Erros",
      icon: Puzzle,
      badge: personalPuzzles.length || undefined,
    },
    { key: "radar", label: "Radar & Aberturas", icon: BarChart3 },
    { key: "spy", label: "Espião de Rivais", icon: Eye },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
          <Link2 className="h-3.5 w-3.5" />
          100% Client-Side • Zero custo de banda no servidor
        </div>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Central Lichess &amp; Chess.com
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Puxe suas partidas públicas sem OAuth, transforme capivaradas em puzzles, cruze
          estatísticas e espione o repertório de qualquer oponente.
        </p>
      </div>

      {/* Barra de conexão pública */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSync(true);
        }}
        className="rounded-2xl border border-white/10 bg-[#10141d] p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <div>
            <label htmlFor="hub-lichess" className="mb-1 block text-xs font-medium text-slate-300">
              Nick no Lichess
            </label>
            <input
              id="hub-lichess"
              type="text"
              value={lichessNick}
              onChange={(e) => setLichessNick(e.target.value)}
              placeholder="ex.: DrNykterstein"
              className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-2 text-sm text-white placeholder:text-slate-600"
            />
          </div>
          <div>
            <label htmlFor="hub-chesscom" className="mb-1 block text-xs font-medium text-slate-300">
              Nick no Chess.com
            </label>
            <input
              id="hub-chesscom"
              type="text"
              value={chesscomNick}
              onChange={(e) => setChesscomNick(e.target.value)}
              placeholder="ex.: Hikaru"
              className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-2 text-sm text-white placeholder:text-slate-600"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={syncing}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-[#052e1c] transition hover:bg-emerald-400 disabled:opacity-60 sm:w-auto"
            >
              {syncing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Sincronizar
            </button>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>Demo rápida com contas públicas:</span>
            <button
              type="button"
              onClick={() => {
                setLichessNick("DrNykterstein");
                setChesscomNick("Hikaru");
                void handleSync(false, "DrNykterstein", "Hikaru");
              }}
              className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-slate-200 transition hover:bg-white/15"
            >
              DrNykterstein + Hikaru
            </button>
          </div>
          {syncInfo && <span className="text-emerald-300">{syncInfo}</span>}
        </div>

        {warnings.length > 0 && (
          <div className="mt-3 space-y-1 rounded-xl border border-amber-500/30 bg-amber-950/20 p-2.5 text-xs text-amber-200">
            {warnings.map((w, i) => (
              <p key={i} className="flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {w}
              </p>
            ))}
          </div>
        )}
      </form>

      {/* Abas */}
      <div
        role="tablist"
        aria-label="Ferramentas de integração"
        className="flex flex-wrap gap-2 border-b border-white/10 pb-3"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm",
                isActive
                  ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                  : "border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/10 hover:text-white"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Conteúdo */}
      <div role="tabpanel">
        {activeTab === "raiox" && <RaioXPanel games={games} loading={syncing} />}
        {activeTab === "puzzles" && <PersonalPuzzlesPanel />}
        {activeTab === "radar" && <RadarPanel games={games} />}
        {activeTab === "spy" && <OpponentSpyPanel />}
      </div>
    </div>
  );
}
