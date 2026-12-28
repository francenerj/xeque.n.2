"use client";

import { useState } from "react";
import { Crown, Info } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Navbar } from "@/components/layout/Navbar";
import { PixCheckoutModal } from "@/components/payments/PixCheckoutModal";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { profile, isDemoMode } = useAuth();
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col bg-[#090b10]">
      <Navbar onOpenCheckout={() => setCheckoutOpen(true)} />

      {isDemoMode && (
        <div className="border-b border-cyan-500/20 bg-cyan-950/30 px-4 py-2 text-center text-xs text-cyan-200">
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>Modo Demo Local:</strong> Supabase não configurado no{" "}
              <code className="rounded bg-black/30 px-1 font-mono">.env.local</code>. Seu
              progresso e PIX simulado funcionam normalmente neste navegador.
            </span>
          </span>
        </div>
      )}

      {profile && !profile.is_pro && (
        <div className="border-b border-emerald-500/20 bg-gradient-to-r from-emerald-950/60 via-[#0e1918] to-amber-950/40 px-4 py-2.5">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <p className="text-slate-200">
              <strong className="text-emerald-300">Acesso gratuito limitado.</strong> Desbloqueie o
              Xeque2 vitalício por apenas <strong>R$ 2,00 via PIX</strong> — sem mensalidade e sem
              anúncios.
            </p>
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-[#052e1c] transition hover:bg-emerald-400"
            >
              <Crown className="h-3.5 w-3.5" />
              Pagar R$ 2,00 via PIX
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>

      <footer className="border-t border-white/[0.06] py-6 text-center text-xs text-slate-500">
        <p>
          Xeque2 — Xadrez completo, sem mensalidade, pelo preço de uma bala. Engine Stockfish WASM
          rodando 100% no seu navegador.
        </p>
      </footer>

      <PixCheckoutModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
    </div>
  );
}
