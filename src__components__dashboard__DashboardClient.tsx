"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Link2,
  Lock,
  Map,
  Microscope,
  Play,
  Puzzle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
  BookOpen,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { PixCheckoutModal } from "@/components/payments/PixCheckoutModal";
import { formatNumberPT, getRankInfo } from "@/lib/utils";

const ALL_MODULES = [
  {
    href: "/integrations",
    title: "Raio-X Lichess & Chess.com",
    desc: "Partidas, Meus Erros, Radar e Espião de Rivais.",
    icon: Link2,
  },
  {
    href: "/analyze",
    title: "Revisão Stockfish",
    desc: "Barra de avaliação, precisão, setas e ponto de virada.",
    icon: Microscope,
  },
  {
    href: "/puzzles",
    title: "Puzzles Ilimitados",
    desc: "Desafio Diário, Rush 3 min, Sobrevivência e Temáticos.",
    icon: Puzzle,
  },
  {
    href: "/story",
    title: "Modo História RPG",
    desc: "3 reinos e lições interativas do zero ao mestre.",
    icon: Map,
  },
  {
    href: "/openings",
    title: "Aberturas & Armadilhas",
    desc: "Repertório SRS e pegadinhas (aplicar e se defender).",
    icon: BookOpen,
  },
  {
    href: "/bots",
    title: "Arena de Bots",
    desc: "Capivara, Agressivo, Muro de Pedra e Chefe Final.",
    icon: Bot,
  },
  {
    href: "/party",
    title: "Modo Party (Variantes)",
    desc: "Xadrez 960, Neblina (Fog of War) e Rei da Colina.",
    icon: Gamepad2,
  },
  {
    href: "/shop",
    title: "Loja Cosmética & Patentes",
    desc: "Temas, sons Web Audio, molduras e escada de patentes.",
    icon: ShoppingBag,
  },
  {
    href: "/play",
    title: "Tabuleiro Livre",
    desc: "Análise ao vivo Stockfish, setas e FEN instantâneo.",
    icon: Play,
  },
];

export function DashboardClient() {
  const {
    profile,
    savedGames,
    personalPuzzles,
    loading,
    enterDemoAccount,
    updateLocalOrRemoteProfile,
  } = useAuth();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [lichessInput, setLichessInput] = useState(profile?.lichess_username ?? "");
  const [chesscomInput, setChesscomInput] = useState(profile?.chesscom_username ?? "");
  const [accountFeedback, setAccountFeedback] = useState<string | null>(null);
  const [savingAccounts, setSavingAccounts] = useState(false);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
        ))}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#10141d] p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-white">Entre para acessar seu painel</h1>
        <p className="mt-2 text-sm text-slate-400">
          Acompanhe sua patente, ofensiva diária, moedas e partidas analisadas em um só lugar.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/login"
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-[#052e1c] transition hover:bg-emerald-400"
          >
            Entrar / Criar conta
          </Link>
          <button
            type="button"
            onClick={() => enterDemoAccount("Enxadrista Demo")}
            className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Explorar Demo Local
          </button>
        </div>
      </div>
    );
  }

  const rankInfo = getRankInfo(profile.xp);

  const handleSaveAccounts = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccounts(true);
    setAccountFeedback(null);
    const { error } = await updateLocalOrRemoteProfile({
      lichess_username: lichessInput.trim() || null,
      chesscom_username: chesscomInput.trim() || null,
    });
    setSavingAccounts(false);
    setAccountFeedback(
      error
        ? `Erro ao salvar: ${error}`
        : "Contas salvas! Abra o Raio-X para sincronizar partidas direto do navegador."
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Boas-vindas */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
            Central do Jogador
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Salve, {profile.display_name}!
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Xadrez completo, sem mensalidade, pelo preço de uma bala.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!profile.is_pro && (
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-[#1c1300] shadow-lg shadow-amber-500/20 transition hover:bg-amber-300"
            >
              <Crown className="h-4 w-4" />
              Liberar Vitalício (R$ 2,00)
            </button>
          )}
          <Link
            href="/analyze"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-[#052e1c] transition hover:bg-emerald-400"
          >
            <Microscope className="h-4 w-4" />
            Analisar Partida
          </Link>
        </div>
      </div>

      {/* KPIs Gamificação */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Patente */}
        <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Patente Atual</span>
            <Trophy className={`h-4 w-4 ${rankInfo.current.colorClass}`} />
          </div>
          <p className={`mt-2 text-lg font-extrabold ${rankInfo.current.colorClass}`}>
            {rankInfo.current.label}
          </p>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${rankInfo.progressPercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {rankInfo.next
              ? `${profile.xp} / ${rankInfo.next.minXp} XP para ${rankInfo.next.label}`
              : `${profile.xp} XP — Nível máximo!`}
          </p>
        </div>

        {/* Ofensiva */}
        <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-[#161513] to-[#10141d] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-amber-200/80">Ofensiva Diária</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-amber-300">
            {profile.streak_days} {profile.streak_days === 1 ? "dia" : "dias"}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Resolva 1 puzzle por dia para manter a chama acesa.
          </p>
        </div>

        {/* Moedas */}
        <div className="rounded-2xl border border-white/10 bg-[#10141d] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Moedas Virtuais</span>
            <Coins className="h-4 w-4 text-yellow-300" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-yellow-200">
            {formatNumberPT(profile.coins)}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-400">
            100% conquistadas jogando — nunca vendidas com dinheiro real.
          </p>
        </div>

        {/* Plano */}
        <div className="rounded-2xl border border-emerald-500/25 bg-[#0e1918] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-200/80">Status da Conta</span>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-lg font-extrabold text-white">
            {profile.is_pro ? "Vitalício Ativo" : "Gratuito Limitado"}
          </p>
          <p className="mt-1.5 text-[11px] text-emerald-200/75">
            {profile.is_pro
              ? "Zero anúncios e zero mensalidades para sempre."
              : "Pague R$ 2,00 uma única vez via PIX para liberar tudo."}
          </p>
        </div>
      </div>

      {/* Desafio Diário + Contas Conectadas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Atalho Desafio Diário & Ações MVP */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-950/50 via-[#10141d] to-[#10141d] p-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <Sparkles className="h-3 w-3" />
              Desafio Diário
            </span>
            <h2 className="mt-3 text-xl font-extrabold text-white">
              Pronto para caçar uma capivarada hoje?
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Resolva o Desafio Diário, encare o Puzzle Rush de 3 minutos ou avance pelos reinos do
              Modo História!
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/puzzles?mode=daily"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-[#052e1c] transition hover:bg-emerald-400"
            >
              <Puzzle className="h-4 w-4" />
              Desafio Diário
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/story"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <Map className="h-4 w-4" />
              Modo História
            </Link>
            <Link
              href="/openings"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <BookOpen className="h-4 w-4" />
              Aberturas
            </Link>
          </div>
        </div>

        {/* Contas Lichess / Chess.com */}
        <form
          onSubmit={handleSaveAccounts}
          className="flex flex-col gap-3.5 rounded-2xl border border-white/10 bg-[#10141d] p-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">Contas Lichess & Chess.com</h2>
              <p className="text-xs text-slate-400">
                Informe apenas seus nicks públicos (sem senha e sem OAuth complexo).
              </p>
            </div>
            <Link2 className="h-5 w-5 text-emerald-400" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="lichess-nick" className="mb-1 block text-xs font-medium text-slate-300">
                Nick no Lichess
              </label>
              <input
                id="lichess-nick"
                type="text"
                value={lichessInput}
                onChange={(e) => setLichessInput(e.target.value)}
                placeholder="ex.: DrNykterstein"
                className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-2 text-sm text-white placeholder:text-slate-600"
              />
            </div>
            <div>
              <label htmlFor="chesscom-nick" className="mb-1 block text-xs font-medium text-slate-300">
                Nick no Chess.com
              </label>
              <input
                id="chesscom-nick"
                type="text"
                value={chesscomInput}
                onChange={(e) => setChesscomInput(e.target.value)}
                placeholder="ex.: Hikaru"
                className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-2 text-sm text-white placeholder:text-slate-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={savingAccounts}
                className="rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/15 disabled:opacity-50"
              >
                {savingAccounts ? "Salvando..." : "Salvar nicks"}
              </button>
              <Link
                href="/integrations"
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25"
              >
                Abrir Raio-X
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <Link
              href="/integrations?tab=puzzles"
              className="text-[11px] font-medium text-amber-300 hover:underline"
            >
              {personalPuzzles.length} {personalPuzzles.length === 1 ? "erro salvo" : "erros salvos"}
            </Link>
          </div>

          {accountFeedback && (
            <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              {accountFeedback}
            </p>
          )}
        </form>
      </div>

      {/* Histórico recente de análises */}
      <div className="rounded-2xl border border-white/10 bg-[#10141d] p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Partidas Analisadas Recentemente</h2>
          <Link href="/analyze" className="text-xs font-semibold text-emerald-400 hover:underline">
            Nova revisão
          </Link>
        </div>

        {savedGames.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-6 text-center text-sm text-slate-400">
            Você ainda não salvou nenhuma partida analisada.{" "}
            <Link href="/analyze" className="font-semibold text-emerald-400 hover:underline">
              Teste o Analisador Stockfish agora
            </Link>
            .
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {savedGames.slice(0, 6).map((g) => (
              <div
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-white">
                    {g.white_player} vs. {g.black_player}{" "}
                    <span className="font-mono text-xs text-slate-400">({g.result})</span>
                  </p>
                  <p className="text-xs text-slate-400">
                    {g.opening_name || "Partida manual"} • Precisão Brancas{" "}
                    <strong className="text-emerald-300">{g.white_accuracy ?? "-"}%</strong> /
                    Pretas <strong className="text-emerald-300">{g.black_accuracy ?? "-"}%</strong>
                  </p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-300 uppercase">
                  {g.source}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Todos os Módulos Liberados */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Gamepad2 className="h-4 w-4 text-emerald-400" />
          <h2 className="text-base font-bold text-white">Explorar Todos os Módulos</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#10141d] p-4 transition hover:border-emerald-500/40 hover:bg-[#141a26]"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300 transition group-hover:scale-105">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-bold text-white">{mod.title}</h3>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-emerald-300" />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{mod.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <PixCheckoutModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
    </div>
  );
}
