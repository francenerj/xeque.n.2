import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { StoryMap } from "@/components/story/StoryMap";

export const metadata: Metadata = {
  title: "Modo História — Do Zero ao Mestre",
};

export default function StoryPage() {
  return (
    <AppShell>
      <StoryMap />
    </AppShell>
  );
}
