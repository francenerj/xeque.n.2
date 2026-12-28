import Link from "next/link";
import {
  ArrowRight,
  Ban,
  Bot,
  Check,
  Cpu,
  Flame,
  Link2,
  Map,
  Microscope,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { MiniDemoBoard } from "@/components/landing/MiniDemoBoard";
import { MoveBadge } from "@/components/ui/Badge";

const FEATURES = [
  {
    icon: Cpu,
    title: "Stockfish WASM no seu navegador",
    desc: "Revisão ilimitada com barra de avaliação, precisão aproximada e detecção de capivaradas sem fila de servidor.",
  },
  {
    icon: Link2,
    title: "Raio-X Lichess & Chess.com",
    desc: "Conecte só pelo nick: importe partidas, descubra seus horários vencedores e espione aberturas de rivais.",
  },
  {
    icon: Puzzle,
    title: "Fábrica de Puzzles & Rush",
    desc: "Transforme seus próprios erros em treino diário, além de Puzzle Rush (3 min), Sobrevivência e Temáticos.",
  },
  {
    icon: Map,
    title: "Modo História estilo RPG",
    desc: "Do Reino dos Peões ao Castelo dos Finais: lições curtas de 2 minutos sobre cravadas, garfos e mates.",
  },
  {
    icon: Bot,
    title: "Bots com Personalidade",
    desc: "Desafie O Capivara, O Agressivo, Muro de Pedra e o Chefe Final com provocações em português.",
  },
  {
    icon: ShieldCheck,
    title: "Zero anúncios. Zero pay-to-win.",
    desc: "Moedas virtuais só são ganhas treinando e jogando. Cosméticos desbloqueáveis sem arrancar dinheiro depois.",
  },
];

const COMPARISON_ROWS = [
  { label: "Revisão de partidas ilimitada", xeque2: true, others: "Limitada ou cara" },
  { label: "Sem mensalidade (pagamento único)", xeque2: true, others: false },
  { label: "Sem anúncios na interface", xeque2: true, others: "Só no plano pago" },
  { label: "Integração Lichess + Chess.com", xeque2: true, others: false },
  { label: "100% em Português do Brasil", xeque2: true, others: "Parcial" },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-[#090b10]">
      <Navbar />

      {/* Hero */}
      <section className="bg-chess-grid relative overflow-hidden border-b border-white/[0.06]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 md:py-20 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
          <div className="flex flex-col items-start gap-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Pagamento único vitalício via PIX • Zero mensalidade
            </div>

            <h1 className="text-[clamp(2.25rem,1.6rem+2.5vw,3.9rem)] leading-[1.06] font-black tracking-tight text-white">
              Xadrez completo, sem mensalidade,{" "}
              <span className="bg-gradient-to-r from-emerald-400 via-emerald-300 to-amber-300 bg-clip-text text-transparent">
                pelo preço de uma bala.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Analise suas partidas com <strong>Stockfish WASM</strong> direto no navegador,
              transforme suas capivaradas em puzzles, estude aberturas e suba de patente. Tudo por{" "}
              <strong className="text-emerald-300">R$ 2,00 uma única vez</strong>.
            </p>

            {/* Badges de classificação como prova visual */}
            <div className="flex flex-wrap items-center gap-1.5">
              <MoveBadge classification="brilliant" showLabel size="md" />
              <MoveBadge classification="great" showLabel size="md" />
              <MoveBadge classification="good" showLabel size="md" />
              <MoveBadge classification="inaccuracy" showLabel size="md" />
              <MoveBadge classification="mistake" showLabel size="md" />
              <MoveBadge classification="blunder" showLabel size="md" />
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link
                href="/checkout"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-extrabold text-[#052e1c] shadow-xl shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                Garantir vitalício por R$ 2,00
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/analyze"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-white/10"
              >
                <Microscope className="h-4 w-4 text-emerald-400" />
                Abrir Analisador Grátis
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Ban className="h-3.5 w-3.5 text-emerald-400" /> Sem anúncios
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-amber-400" /> Ofensiva &amp; Patentes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 text-yellow-300" /> Mobile-first
              </span>
            </div>
          </div>

          {/* Mini tabuleiro interativo */}
          <div className="mx-auto w-full max-w-[460px] lg:ml-auto lg:mr-0">
            <MiniDemoBoard />
          </div>
        </div>
      </section>

      {/* Comparativo de preço */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <p className="text-xs font-bold tracking-wider text-emerald-400 uppercase">
            Conta simples
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
            Por que pagar R$ 400+ por ano se a engine roda no seu celular?
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-400 sm:text-base">
            Enquanto plataformas tradicionais cobram assinatura para rodar Stockfish em servidores
            caros, o Xeque2 executa tudo no cliente via WebAssembly — custo de servidor próximo de
            zero, preço justo para todo brasileiro.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#10141d]">
          <div className="grid grid-cols-[1.4fr_0.8fr_0.9fr] border-b border-white/10 bg-[#161c28] px-4 py-3 text-xs font-bold sm:px-6 sm:text-sm">
            <span className="text-slate-300">Recurso</span>
            <span className="text-center text-emerald-300">Xeque2 (R$ 2,00 único)</span>
            <span className="text-center text-slate-400">Assinaturas (R$ 35–55/mês)</span>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {COMPARISON_ROWS.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-[1.4fr_0.8fr_0.9fr] items-center px-4 py-3.5 text-xs sm:px-6 sm:text-sm"
              >
                <span className="font-medium text-slate-200">{row.label}</span>
                <span className="flex justify-center">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                    <Check className="h-4 w-4" />
                  </span>
                </span>
                <span className="flex justify-center text-center text-xs text-slate-400">
                  {row.others === false ? (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-red-500/15 text-red-400">
                      <X className="h-4 w-4" />
                    </span>
                  ) : (
                    row.others
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Grade de Módulos */}
      <section className="border-t border-white/[0.06] bg-[#0b0e15] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <p className="text-xs font-bold tracking-wider text-amber-400 uppercase">
              Tudo no mesmo lugar
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              A fluidez do Lichess, o engajamento do Duolingo e o polimento que você merece.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <article
                  key={f.title}
                  className="rounded-2xl border border-white/[0.08] bg-[#10141d] p-5 transition hover:border-emerald-500/35"
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{f.desc}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Final */}
      <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/60 via-[#10141d] to-amber-950/30 p-8 sm:p-12">
          <h2 className="text-2xl font-black tracking-tight text-white sm:text-4xl">
            Pague R$ 2,00 uma vez. Evolua no xadrez para sempre.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300 sm:text-base">
            PIX instantâneo, liberação automática e acesso imediato ao Analisador Stockfish,
            Dashboard e todas as atualizações futuras.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/checkout"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-7 py-3.5 text-sm font-extrabold text-[#052e1c] shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              Desbloquear via PIX (R$ 2,00)
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-7 py-3.5 text-sm font-bold text-white transition hover:bg-white/10"
            >
              Entrar no Dashboard
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06] py-8 text-center text-xs text-slate-500">
        Xeque2 © {new Date().getFullYear()} — Feito para a comunidade brasileira de xadrez.
      </footer>
    </div>
  );
}
