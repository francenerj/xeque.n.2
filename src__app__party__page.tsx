import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { PartyMode } from "@/components/party/PartyMode";

export const metadata: Metadata = {
  title: "Modo Party (Variantes)",
};

export default function PartyPage() {
  return (
    <AppShell>
      <PartyMode />
    </AppShell>
  );
}
