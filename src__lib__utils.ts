import type { BoardThemeConfig, BoardThemeId, RankTier } from "@/types/chess";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function formatNumberPT(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

export function formatDatePT(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export interface RankDefinition {
  tier: RankTier;
  label: string;
  minXp: number;
  maxXp: number;
  colorClass: string;
  badgeBg: string;
}

export const RANK_LADDER: RankDefinition[] = [
  {
    tier: "madeira",
    label: "Madeira",
    minXp: 0,
    maxXp: 199,
    colorClass: "text-amber-300",
    badgeBg: "bg-amber-950/60 border-amber-700/40",
  },
  {
    tier: "bronze",
    label: "Bronze",
    minXp: 200,
    maxXp: 499,
    colorClass: "text-orange-300",
    badgeBg: "bg-orange-950/60 border-orange-600/40",
  },
  {
    tier: "prata",
    label: "Prata",
    minXp: 500,
    maxXp: 999,
    colorClass: "text-slate-200",
    badgeBg: "bg-slate-800/80 border-slate-500/40",
  },
  {
    tier: "ouro",
    label: "Ouro",
    minXp: 1000,
    maxXp: 1799,
    colorClass: "text-yellow-300",
    badgeBg: "bg-yellow-950/50 border-yellow-500/40",
  },
  {
    tier: "platina",
    label: "Platina",
    minXp: 1800,
    maxXp: 2999,
    colorClass: "text-cyan-300",
    badgeBg: "bg-cyan-950/50 border-cyan-500/40",
  },
  {
    tier: "diamante",
    label: "Diamante",
    minXp: 3000,
    maxXp: 4999,
    colorClass: "text-sky-300",
    badgeBg: "bg-sky-950/50 border-sky-400/40",
  },
  {
    tier: "grao_mestre",
    label: "Grão-Mestre do Clube",
    minXp: 5000,
    maxXp: 10000,
    colorClass: "text-emerald-300",
    badgeBg: "bg-emerald-950/60 border-emerald-400/50",
  },
];

export function getRankInfo(xp: number): {
  current: RankDefinition;
  next: RankDefinition | null;
  progressPercent: number;
} {
  let current = RANK_LADDER[0];
  let idx = 0;
  for (let i = 0; i < RANK_LADDER.length; i++) {
    if (xp >= RANK_LADDER[i].minXp) {
      current = RANK_LADDER[i];
      idx = i;
    }
  }
  const next = idx < RANK_LADDER.length - 1 ? RANK_LADDER[idx + 1] : null;
  if (!next) {
    return { current, next: null, progressPercent: 100 };
  }
  const span = next.minXp - current.minXp;
  const pct = Math.min(100, Math.max(0, Math.round(((xp - current.minXp) / span) * 100)));
  return { current, next, progressPercent: pct };
}

export const BOARD_THEMES: Record<BoardThemeId, BoardThemeConfig> = {
  emerald: {
    id: "emerald",
    name: "Esmeralda Xeque2",
    lightSquare: "#d9e6dc",
    darkSquare: "#2b6f57",
    highlightFrom: "rgba(250, 204, 21, 0.34)",
    highlightTo: "rgba(16, 185, 129, 0.45)",
    accentArrow: "#10b981",
  },
  wood: {
    id: "wood",
    name: "Madeira Clássica",
    lightSquare: "#eedcc1",
    darkSquare: "#9f6b43",
    highlightFrom: "rgba(245, 158, 11, 0.35)",
    highlightTo: "rgba(234, 179, 8, 0.46)",
    accentArrow: "#f59e0b",
  },
  slate: {
    id: "slate",
    name: "Ardósia Noturna",
    lightSquare: "#cbd5e1",
    darkSquare: "#334155",
    highlightFrom: "rgba(56, 189, 248, 0.32)",
    highlightTo: "rgba(14, 165, 233, 0.45)",
    accentArrow: "#38bdf8",
  },
  neon: {
    id: "neon",
    name: "Neon Cyber",
    lightSquare: "#cbd5f5",
    darkSquare: "#253159",
    highlightFrom: "rgba(34, 211, 238, 0.36)",
    highlightTo: "rgba(52, 211, 153, 0.48)",
    accentArrow: "#22d3ee",
  },
};

export function getBoardTheme(themeId?: string | null): BoardThemeConfig {
  if (themeId && themeId in BOARD_THEMES) {
    return BOARD_THEMES[themeId as BoardThemeId];
  }
  return BOARD_THEMES.emerald;
}
