import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { OpeningsTrainer } from "@/components/openings/OpeningsTrainer";

export const metadata: Metadata = {
  title: "Treinador de Aberturas e Armadilhas",
};

export default function OpeningsPage() {
  return (
    <AppShell>
      <OpeningsTrainer />
    </AppShell>
  );
}
