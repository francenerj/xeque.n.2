import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { BotsArena } from "@/components/bots/BotsArena";

export const metadata: Metadata = {
  title: "Arena de Bots",
};

export default function BotsPage() {
  return (
    <AppShell>
      <BotsArena />
    </AppShell>
  );
}
