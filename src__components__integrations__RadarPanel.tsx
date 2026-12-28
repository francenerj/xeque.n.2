"use client";

import { useMemo } from "react";
import { BarChart3, Clock, Compass, Flame, TrendingDown, TrendingUp } from "lucide-react";
import { computeCrossPlatformRadar } from "@/lib/integrations/stats";
import type { BucketStat, NormalizedExternalGame } from "@/types/integrations";

interface RadarPanelProps {
  games: NormalizedExternalGame[];
}

function StackedWinBar({ wins, draws, losses }: { wins: number; draws: number; losses: number }) {
  const total = wins + draws + losses;
  if (total === 0) return <div className="h-2 w-full rounded-full bg-white/10" />;
  const wPct = (wins / total) * 100;
  const dPct = (draws / total) * 100;
  const lPct = (losses / total) * 100;
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/5">
      <div className="h-full bg-emerald-400" style={{ width: `${wPct}%` }} title={`${wins} vitórias`} />
      <div className="h-full bg-slate-400" style={{ width: `${dPct}%` }} title={`${draws} empates`} />
      <div className="h-full bg-red-400" style={{ width: `${lPct}%` }} title={`${losses} derrotas`} />
    </div>
  );
}

function BucketCard({ title, buckets }: { title: string; buckets: BucketStat[] }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
      <h3 className="mb-3 text-sm font-bold text-white">{title}</h3>
      {buckets.length === 0 ? (
        <p className="text-xs text-slate-500">Sem dados suficientes.</p>
      ) : (
        <div className="space-y-3">
          {buckets.map((b) => (
            <div key={b.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">{b.label}</span>
                <span className="font-mono text-slate-400">
                  <strong className="text-emerald-300">{b.winRate}%</strong> ({b.games}j •{" "}
                  {b.wins}V/{b.draws}E/{b.losses}D)
                </span>
              </div>
              <StackedWinBar wins={b.wins} draws={b.draws} losses={b.losses} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function RadarPanel({ games }: RadarPanelProps) {
  const radar = useMemo(() => computeCrossPlatformRadar(games), [games]);

  if (games.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-[#10141d] p-10 text-center">
        <BarChart3 className="mx-auto mb-3 h-8 w-8 text-slate-500" />
        <h3 className="text-base font-bold text-white">Radar aguardando suas partidas</h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
          Sincronize seu Lichess e/ou Chess.com para cruzar aberturas, cores, ritmos e horários em
          que você mais vence ou perde.
        </p>
      </div>
    );
  }

  const maxHourGames = Math.max(1, ...radar.byHour.map((h) => h.games));

  return (
    <div className="flex flex-col gap-5">
      {/* Resumo geral */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
          <p className="text-xs text-slate-400">Taxa de Vitória Unificada</p>
          <p className="mt-1 font-mono text-3xl font-extrabold text-emerald-300">
            {radar.winRate}%
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {radar.totalGames} partidas ({radar.wins}V • {radar.draws}E • {radar.losses}D)
          </p>
          <div className="mt-2.5">
            <StackedWinBar wins={radar.wins} draws={radar.draws} losses={radar.losses} />
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/20 p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
            <TrendingUp className="h-4 w-4" />
            Melhor Horário
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-white">
            {radar.bestPeriod ? radar.bestPeriod.label : "Coletando dados"}
          </p>
          {radar.bestPeriod && (
            <p className="mt-1 text-xs text-emerald-200/80">
              {radar.bestPeriod.winRate}% de vitórias em {radar.bestPeriod.games} jogos
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-amber-500/20 bg-amber-950/15 p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
            <TrendingDown className="h-4 w-4" />
            Horário de Atenção
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-white">
            {radar.worstPeriod ? radar.worstPeriod.label : "Pouca variação"}
          </p>
          {radar.worstPeriod && (
            <p className="mt-1 text-xs text-amber-200/80">
              {radar.worstPeriod.winRate}% de vitórias em {radar.worstPeriod.games} jogos
            </p>
          )}
        </div>
      </div>

      {/* Plataforma, Cor e Ritmo */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <BucketCard title="Por Plataforma" buckets={radar.byPlatform} />
        <BucketCard title="Por Cor" buckets={radar.byColor} />
        <BucketCard title="Por Ritmo" buckets={radar.bySpeed} />
      </div>

      {/* Desempenho por Horário do Dia */}
      <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
            <Clock className="h-4 w-4 text-emerald-400" />
            Desempenho por Hora do Dia (horário local)
          </h3>
          <span className="text-[11px] text-slate-400">
            Verde ≥ 55% vitórias • Âmbar 40–54% • Vermelho &lt; 40%
          </span>
        </div>

        <div className="grid h-28 grid-cols-[repeat(24,minmax(0,1fr))] items-end gap-1 pt-2">
          {radar.byHour.map((bin) => {
            const heightPct = bin.games > 0 ? Math.max(18, Math.round((bin.games / maxHourGames) * 100)) : 6;
            const color =
              bin.games === 0
                ? "bg-white/[0.06]"
                : bin.winRate >= 55
                  ? "bg-emerald-400"
                  : bin.winRate >= 40
                    ? "bg-amber-400"
                    : "bg-red-400";
            return (
              <div
                key={bin.hour}
                title={`${String(bin.hour).padStart(2, "0")}h: ${bin.games} jogos, ${bin.winRate}% vitórias`}
                className="flex h-full flex-col items-center justify-end gap-1"
              >
                <div className={`w-full rounded-t-sm transition-all ${color}`} style={{ height: `${heightPct}%` }} />
                {bin.hour % 3 === 0 ? (
                  <span className="font-mono text-[9px] text-slate-500">{bin.hour}h</span>
                ) : (
                  <span className="h-[13px]" />
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {radar.byPeriod.map((p) => (
            <div key={p.key} className="rounded-xl border border-white/[0.08] bg-[#090b10] p-3">
              <p className="text-xs font-semibold text-slate-200">{p.label}</p>
              <p className="mt-1 font-mono text-sm font-bold text-white">
                {p.winRate}% <span className="text-[11px] font-normal text-slate-400">({p.games}j)</span>
              </p>
              <div className="mt-2">
                <StackedWinBar wins={p.wins} draws={p.draws} losses={p.losses} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Radar de Aberturas */}
      <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
        <div className="mb-3 flex items-center gap-1.5">
          <Compass className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-white">
            Radar de Aberturas (Lichess + Chess.com)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="pb-2 font-semibold">Abertura</th>
                <th className="pb-2 text-center font-semibold">Jogos</th>
                <th className="pb-2 text-center font-semibold">B / P</th>
                <th className="pb-2 text-center font-semibold">Vitórias</th>
                <th className="w-40 pb-2 font-semibold">Distribuição</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {radar.topOpenings.map((o) => (
                <tr key={o.name} className="transition hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3">
                    <span className="font-semibold text-white">{o.name}</span>
                    {o.eco && (
                      <span className="ml-1.5 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                        {o.eco}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-center font-mono text-slate-300">{o.games}</td>
                  <td className="py-2.5 text-center font-mono text-slate-400">
                    {o.colorSplit.white}/{o.colorSplit.black}
                  </td>
                  <td className="py-2.5 text-center font-mono font-bold">
                    <span
                      className={
                        o.winRate >= 55
                          ? "text-emerald-300"
                          : o.winRate >= 40
                            ? "text-amber-300"
                            : "text-red-300"
                      }
                    >
                      {o.winRate}%
                    </span>
                  </td>
                  <td className="py-2.5">
                    <StackedWinBar wins={o.wins} draws={o.draws} losses={o.losses} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500">
          <Flame className="h-3.5 w-3.5 text-amber-400" />
          Dica: use a aba <strong>Espião de Adversários</strong> para comparar com o repertório do
          seu próximo oponente.
        </p>
      </div>
    </div>
  );
}
