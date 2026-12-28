import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { FreePlayBoard } from "@/components/play/FreePlayBoard";

export const metadata: Metadata = {
  title: "Tabuleiro Interativo",
};

export default function PlayPage() {
  return (
    <AppShell>
      <FreePlayBoard />
    </AppShell>
  );
}
