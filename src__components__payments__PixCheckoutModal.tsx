"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Crown,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Modal } from "@/components/ui/Modal";
import { formatBRL, LIFETIME_PRICE_BRL_FALLBACK } from "@/lib/payments/display";
import type { PixChargeResponse } from "@/types/database";

interface PixCheckoutPanelProps {
  onSuccess?: () => void;
}

export function PixCheckoutPanel({ onSuccess }: PixCheckoutPanelProps) {
  const { profile, isDemoMode, refreshProfile, markProLocally, enterDemoAccount } = useAuth();
  const [charge, setCharge] = useState<PixChargeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [paid, setPaid] = useState(false);

  const isAlreadyPro = Boolean(profile?.is_pro) || paid;

  const generateCharge = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/payments/create-pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isDemoMode
            ? {
                userId: profile?.id ?? "demo-local-user",
                email: profile?.email ?? "demo@xeque2.com.br",
                displayName: profile?.display_name ?? "Jogador Demo",
              }
            : {}
        ),
      });

      const data = (await res.json()) as PixChargeResponse & { error?: string };
      if (!res.ok) {
        setError(data.error || "Não foi possível gerar o PIX agora.");
        return;
      }
      setCharge(data);
    } catch {
      setError("Falha de conexão ao gerar cobrança PIX.");
    } finally {
      setLoading(false);
    }
  }, [isDemoMode, profile]);

  // Polling leve enquanto aguarda pagamento PIX real
  useEffect(() => {
    if (!charge || charge.status === "paid" || paid) return;
    const interval = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/payments/status?chargeId=${encodeURIComponent(charge.chargeId)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { status?: string };
        if (data.status === "paid") {
          setPaid(true);
          if (isDemoMode) {
            markProLocally(charge.provider);
          } else {
            await refreshProfile();
          }
          onSuccess?.();
        }
      } catch {
        // Silencia falha transitória de polling
      }
    }, 3500);

    return () => window.clearInterval(interval);
  }, [charge, paid, isDemoMode, markProLocally, refreshProfile, onSuccess]);

  const handleCopy = async () => {
    if (!charge?.brCode) return;
    try {
      await navigator.clipboard.writeText(charge.brCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Não foi possível copiar automaticamente. Selecione o código manualmente.");
    }
  };

  const handleMockConfirm = async () => {
    if (!charge) return;
    setConfirming(true);
    setError(null);
    try {
      const res = await fetch("/api/payments/mock-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chargeId: charge.chargeId }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Não foi possível simular a confirmação.");
        return;
      }

      if (isDemoMode && !profile) {
        enterDemoAccount("Jogador Pro");
      }
      setPaid(true);
      if (isDemoMode) {
        markProLocally("mock");
      } else {
        await refreshProfile();
      }
      onSuccess?.();
    } catch {
      setError("Erro de rede ao simular pagamento.");
    } finally {
      setConfirming(false);
    }
  };

  if (isAlreadyPro) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-950/25 p-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-white">Acesso Vitalício Ativado!</h3>
          <p className="mt-1 text-sm text-slate-300">
            Bem-vindo ao Xeque2 completo. Sem mensalidades, sem anúncios — pra sempre seu.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/analyze"
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-[#052e1c] transition hover:bg-emerald-400"
          >
            Abrir Analisador Stockfish
          </Link>
          <Link
            href="/dashboard"
            className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Ir para o Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Resumo de preço */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
            <Crown className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white">Xeque2 Vitalício</p>
            <p className="text-xs text-emerald-200/80">Pagamento único • Nunca mais pague</p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="whitespace-nowrap font-mono text-2xl font-extrabold text-emerald-300">
            {charge ? formatBRL(charge.amountCents) : LIFETIME_PRICE_BRL_FALLBACK}
          </p>
          <p className="whitespace-nowrap text-[10px] font-medium text-slate-400 line-through">
            R$ 49,90/mês
          </p>
        </div>
      </div>

      {!charge ? (
        <div className="flex flex-col gap-4">
          <ul className="space-y-2 text-sm text-slate-300">
            <li className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
              Revisão ilimitada com Stockfish WASM no seu navegador
            </li>
            <li className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
              Zero anúncios, zero travamentos e zero pay-to-win
            </li>
            <li className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
              Acesso garantido a todos os módulos (Lichess, Chess.com, Puzzles, Bots, História)
            </li>
          </ul>

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </p>
          )}

          {!profile && !isDemoMode ? (
            <Link
              href="/login?next=/checkout"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-[#052e1c] transition hover:bg-emerald-400"
            >
              Entrar ou criar conta para gerar PIX
            </Link>
          ) : (
            <button
              type="button"
              onClick={generateCharge}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-[#052e1c] shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando QR Code PIX...
                </>
              ) : (
                <>
                  <QrCode className="h-4 w-4" />
                  Gerar PIX de R$ 2,00
                </>
              )}
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <div className="rounded-2xl border border-white/15 bg-white p-3 shadow-xl">
            {/* Data URL local gerado pela biblioteca qrcode (zero dependência externa) */}
            <img
              src={charge.qrCodeDataUrl}
              alt="QR Code PIX de R$ 2,00 para liberar o Xeque2 vitalício"
              width={220}
              height={220}
              className="h-[220px] w-[220px] rounded-lg"
            />
          </div>

          <div className="w-full space-y-2">
            <label htmlFor="pix-brcode" className="block text-xs font-medium text-slate-400">
              PIX Copia e Cola
            </label>
            <div className="flex gap-2">
              <input
                id="pix-brcode"
                type="text"
                readOnly
                value={charge.brCode}
                className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-2.5 font-mono text-xs text-slate-200"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
              >
                {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copiado!" : "Copiar"}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
            Aguardando confirmação automática do PIX...
          </div>

          {charge.mockEnabled && (
            <div className="w-full rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <p className="mb-2 text-center text-xs text-amber-200">
                <strong>Ambiente de Desenvolvimento (MOCK_PAYMENTS=true):</strong> clique abaixo
                para simular a aprovação instantânea do webhook.
              </p>
              <button
                type="button"
                onClick={handleMockConfirm}
                disabled={confirming}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-[#1c1300] transition hover:bg-amber-300 disabled:opacity-60"
              >
                {confirming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
                Simular Pagamento Aprovado (R$ 2,00)
              </button>
            </div>
          )}

          {error && (
            <p className="w-full rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        Arquitetura pronta para webhook Mercado Pago e Asaas
      </div>
    </div>
  );
}

interface PixCheckoutModalProps {
  open: boolean;
  onClose: () => void;
}

export function PixCheckoutModal({ open, onClose }: PixCheckoutModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Liberar Xeque2 Vitalício"
      description="Pague uma única vez via PIX e tenha acesso completo para sempre."
    >
      <PixCheckoutPanel />
    </Modal>
  );
}
