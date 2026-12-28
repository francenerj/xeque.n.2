import { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PuzzlesHub } from "@/components/puzzles/PuzzlesHub";

export const metadata: Metadata = {
  title: "Puzzles Ilimitados",
};

export default function PuzzlesPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
            Carregando puzzles...
          </div>
        }
      >
        <PuzzlesHub />
      </Suspense>
    </AppShell>
  );
}
