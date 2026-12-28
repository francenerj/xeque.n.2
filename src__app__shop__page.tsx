import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { ShopAndRanks } from "@/components/shop/ShopAndRanks";

export const metadata: Metadata = {
  title: "Loja Cosmética & Patentes",
};

export default function ShopPage() {
  return (
    <AppShell>
      <ShopAndRanks />
    </AppShell>
  );
}
