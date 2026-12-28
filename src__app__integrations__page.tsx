import { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { IntegrationsHub } from "@/components/integrations/IntegrationsHub";

export const metadata: Metadata = {
  title: "Raio-X Lichess & Chess.com",
};

export default function IntegrationsPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
            Carregando central de integrações...
          </div>
        }
      >
        <IntegrationsHub />
      </Suspense>
    </AppShell>
  );
}
