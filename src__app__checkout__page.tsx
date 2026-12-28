import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { PixCheckoutPanel } from "@/components/payments/PixCheckoutModal";

export const metadata: Metadata = {
  title: "Checkout PIX — R$ 2,00 Vitalício",
};

export default function CheckoutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-md py-4">
        <div className="mb-5 text-center">
          <h1 className="text-2xl font-black tracking-tight text-white">
            Desbloquear Xeque2 Vitalício
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Um único PIX de R$ 2,00. Sem renovação, sem surpresas e sem anúncios.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#10141d] p-5 shadow-2xl">
          <PixCheckoutPanel />
        </div>
      </div>
    </AppShell>
  );
}
