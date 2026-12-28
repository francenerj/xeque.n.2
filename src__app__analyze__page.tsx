import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { PgnAnalyzer } from "@/components/analyzer/PgnAnalyzer";

export const metadata: Metadata = {
  title: "Revisão de Partida (Stockfish WASM)",
};

export default function AnalyzePage() {
  return (
    <AppShell>
      <PgnAnalyzer />
    </AppShell>
  );
}
