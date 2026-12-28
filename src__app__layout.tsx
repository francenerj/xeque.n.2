import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "@/components/auth/AuthProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Xeque2 — Xadrez completo pelo preço de uma bala (R$ 2,00)",
    template: "%s | Xeque2",
  },
  description:
    "Xadrez completo, sem mensalidade, pelo preço de uma bala. Analisador Stockfish no navegador, puzzles ilimitados, treino de aberturas e gamificação por R$ 2,00 vitalício via PIX.",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Xeque2 — Xadrez completo pelo preço de uma bala",
    description:
      "Revisão de partidas com Stockfish WASM no seu navegador, sem anúncios e sem mensalidade. Pagamento único de R$ 2,00 via PIX.",
    locale: "pt_BR",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#090b10",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-dvh bg-[#090b10] font-sans text-[#f3f6fb] antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
