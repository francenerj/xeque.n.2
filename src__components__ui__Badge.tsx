"use client";

import { CLASSIFICATION_META } from "@/lib/chess/analysis";
import { cn } from "@/lib/utils";
import type { MoveClassification } from "@/types/chess";

interface MoveBadgeProps {
  classification: MoveClassification;
  showLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function MoveBadge({
  classification,
  showLabel = false,
  size = "sm",
  className,
}: MoveBadgeProps) {
  const meta = CLASSIFICATION_META[classification];
  return (
    <span
      title={`${meta.label}: ${meta.description}`}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-semibold tracking-tight whitespace-nowrap",
        meta.bgClass,
        meta.textClass,
        meta.borderClass,
        size === "sm" ? "px-1.5 py-0.5 text-[11px] leading-none" : "px-2.5 py-1 text-xs leading-none",
        className
      )}
    >
      <span className="font-mono font-bold">{meta.symbol}</span>
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
}

interface PillProps {
  children: React.ReactNode;
  variant?: "emerald" | "amber" | "slate" | "cyan" | "red";
  className?: string;
}

export function Pill({ children, variant = "slate", className }: PillProps) {
  const styles: Record<NonNullable<PillProps["variant"]>, string> = {
    emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    slate: "bg-white/5 text-slate-300 border-white/10",
    cyan: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    red: "bg-red-500/15 text-red-300 border-red-500/30",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
