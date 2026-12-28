"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Bot,
  ChevronDown,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  LayoutDashboard,
  Link2,
  LogOut,
  Map,
  Menu,
  Microscope,
  Play,
  Puzzle,
  ShoppingBag,
  Sparkles,
  Swords,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { getFrameClass } from "@/data/cosmetics";
import { cn, formatNumberPT } from "@/lib/utils";

interface NavbarProps {
  onOpenCheckout?: () => void;
}

const PRIMARY_LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/analyze", label: "Analisar", icon: Microscope },
  { href: "/puzzles", label: "Puzzles", icon: Puzzle },
  { href: "/bots", label: "Bots", icon: Bot },
  { href: "/shop", label: "Loja", icon: ShoppingBag },
];

const MORE_LINKS = [
  { href: "/integrations", label: "Raio-X Lichess/Chess.com", icon: Link2 },
  { href: "/story", label: "Modo História RPG", icon: Map },
  { href: "/openings", label: "Aberturas & Armadilhas", icon: BookOpen },
  { href: "/party", label: "Modo Party (Variantes)", icon: Gamepad2 },
  { href: "/play", label: "Tabuleiro Livre", icon: Play },
];

const ALL_LINKS = [...PRIMARY_LINKS, ...MORE_LINKS];

export function Navbar({ onOpenCheckout }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, signOut, isDemoMode } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    setMobileOpen(false);
    router.push("/");
  };

  const moreActive = MORE_LINKS.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090b10]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Marca */}
        <Link href={profile ? "/dashboard" : "/"} className="flex items-center gap-2.5 group shrink-0">
          <div
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-[#052e1c] transition group-hover:scale-105",
              profile ? getFrameClass(profile.selected_frame) : "shadow-lg shadow-emerald-500/20"
            )}
          >
            <Swords className="h-5 w-5" strokeWidth={2.5} />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-base font-extrabold tracking-tight text-white">
              Xeque<span className="text-emerald-400">2</span>
            </span>
            <span className="hidden text-[10px] font-medium text-slate-400 sm:block">
              R$ 2,00 vitalício
            </span>
          </div>
        </Link>

        {/* Links Desktop */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Navegação principal">
          {PRIMARY_LINKS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] font-medium whitespace-nowrap transition",
                  active
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}

          {/* Menu "Mais" */}
          <div className="relative" ref={moreRef}>
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className={cn(
                "flex items-center gap-1 rounded-lg px-2.5 py-2 text-[13px] font-medium whitespace-nowrap transition",
                moreActive || moreOpen
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              )}
            >
              <span>Mais</span>
              <ChevronDown className={cn("h-3.5 w-3.5 transition", moreOpen && "rotate-180")} />
            </button>

            {moreOpen && (
              <div className="absolute left-0 top-full z-50 mt-2 w-60 rounded-2xl border border-white/12 bg-[#10141d] p-1.5 shadow-2xl">
                {MORE_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition",
                        active
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "text-slate-200 hover:bg-white/5 hover:text-white"
                      )}
                    >
                      <Icon className="h-4 w-4 text-emerald-400" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Status / Ações */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {profile ? (
            <>
              <div className="hidden items-center gap-1.5 xl:flex">
                <span
                  title="Ofensiva diária"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300"
                >
                  <Flame className="h-3.5 w-3.5" />
                  {profile.streak_days}d
                </span>
                <Link
                  href="/shop"
                  title="Moedas virtuais — abrir Loja"
                  className="inline-flex items-center gap-1 rounded-full border border-yellow-500/20 bg-yellow-500/10 px-2.5 py-1 text-xs font-semibold text-yellow-200 transition hover:bg-yellow-500/20"
                >
                  <Coins className="h-3.5 w-3.5" />
                  {formatNumberPT(profile.coins)}
                </Link>
              </div>

              {profile.is_pro ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                  <Crown className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Vitalício</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onOpenCheckout ? onOpenCheckout() : router.push("/checkout")
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold whitespace-nowrap text-[#052e1c] transition hover:bg-emerald-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Liberar R$ 2
                </button>
              )}

              {isDemoMode && (
                <span
                  title="Supabase não configurado: dados salvos apenas neste navegador"
                  className="hidden rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 2xl:inline-flex"
                >
                  Demo Local
                </span>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                title="Sair"
                aria-label="Sair da conta"
                className="hidden rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white lg:inline-flex"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
              >
                Entrar
              </Link>
              <Link
                href="/checkout"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold whitespace-nowrap text-[#052e1c] shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                Desbloquear por R$ 2
              </Link>
            </div>
          )}

          {/* Menu mobile / tablet */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileOpen}
            className="inline-flex rounded-lg p-2 text-slate-300 transition hover:bg-white/10 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Gaveta mobile */}
      {mobileOpen && (
        <div className="max-h-[80dvh] overflow-y-auto border-t border-white/[0.08] bg-[#0e121b] px-4 py-3 lg:hidden">
          <nav className="grid grid-cols-1 gap-1 sm:grid-cols-2" aria-label="Menu mobile">
            {ALL_LINKS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium",
                    active ? "bg-emerald-500/15 text-emerald-300" : "text-slate-200 hover:bg-white/5"
                  )}
                >
                  <Icon className="h-4 w-4 text-emerald-400" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="my-2 border-t border-white/10" />
          {profile ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 px-3 py-1 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Flame className="h-3.5 w-3.5" /> {profile.streak_days}d ofensiva
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-yellow-200">
                  <Coins className="h-3.5 w-3.5" /> {formatNumberPT(profile.coins)} moedas
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-300 hover:bg-red-500/10"
              >
                <LogOut className="h-4 w-4" />
                Sair da conta
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-white/10 px-3 py-2.5 text-center text-sm font-medium text-white"
              >
                Entrar
              </Link>
              <Link
                href="/checkout"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-emerald-500 px-3 py-2.5 text-center text-sm font-bold text-[#052e1c]"
              >
                Liberar vitalício por R$ 2,00
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
