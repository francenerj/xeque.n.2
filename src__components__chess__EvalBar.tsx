"use client";

import { evalToWhiteBarPercent, formatEvalLabel } from "@/lib/chess/analysis";
import { cn } from "@/lib/utils";
import type { EngineScore } from "@/types/chess";

interface EvalBarProps {
  score: EngineScore;
  orientation?: "white" | "black";
  layout?: "vertical" | "horizontal";
  analyzing?: boolean;
  className?: string;
}

export function EvalBar({
  score,
  orientation = "white",
  layout = "vertical",
  analyzing = false,
  className,
}: EvalBarProps) {
  const whitePercent = evalToWhiteBarPercent(score);
  const label = formatEvalLabel(score);
  const whiteAdvantage = score.mate !== null ? score.mate >= 0 : score.cp >= 0;

  if (layout === "horizontal") {
    return (
      <div
        className={cn(
          "relative flex h-6 w-full overflow-hidden rounded-full border border-white/15 bg-[#1b2230]",
          className
        )}
        aria-label={`Avaliação da posição: ${label}`}
      >
        <div
          className="h-full bg-[#e8edf5] transition-all duration-300 ease-out"
          style={{ width: `${whitePercent}%` }}
        />
        <span
          className={cn(
            "pointer-events-none absolute top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold",
            whiteAdvantage ? "left-2.5 text-[#0f172a]" : "right-2.5 text-slate-100",
            analyzing && "animate-subtle-pulse"
          )}
        >
          {label}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex h-full w-7 shrink-0 flex-col overflow-hidden rounded-lg border border-white/15 bg-[#1a202c] sm:w-8",
        orientation === "white" ? "justify-end" : "justify-start",
        className
      )}
      aria-label={`Avaliação da posição: ${label}`}
    >
      <div
        className="w-full bg-[#ecf1f8] transition-all duration-300 ease-out"
        style={{ height: `${whitePercent}%` }}
      />
      <span
        className={cn(
          "pointer-events-none absolute inset-x-0 text-center font-mono text-[10px] font-extrabold leading-none",
          orientation === "white"
            ? whiteAdvantage
              ? "bottom-1.5 text-[#0f172a]"
              : "top-1.5 text-white"
            : whiteAdvantage
              ? "top-1.5 text-[#0f172a]"
              : "bottom-1.5 text-white",
          analyzing && "animate-subtle-pulse"
        )}
      >
        {label}
      </span>
    </div>
  );
}
