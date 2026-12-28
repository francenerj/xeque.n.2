"use client";

import { useEffect, useRef } from "react";
import { Zap } from "lucide-react";
import { CLASSIFICATION_META } from "@/lib/chess/analysis";
import { cn } from "@/lib/utils";
import type { AnalyzedMove } from "@/types/chess";

interface MoveListProps {
  moves: Array<{
    ply: number;
    moveNumber: number;
    color: "w" | "b";
    san: string;
    classification?: AnalyzedMove["classification"];
    isTurningPoint?: boolean;
  }>;
  currentPly: number;
  onSelectPly: (ply: number) => void;
  className?: string;
}

export function MoveList({ moves, currentPly, onSelectPly, className }: MoveListProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [currentPly]);

  const rows: Array<{
    moveNumber: number;
    white?: MoveListProps["moves"][number];
    black?: MoveListProps["moves"][number];
  }> = [];

  for (const m of moves) {
    let row = rows[rows.length - 1];
    if (!row || row.moveNumber !== m.moveNumber) {
      row = { moveNumber: m.moveNumber };
      rows.push(row);
    }
    if (m.color === "w") row.white = m;
    else row.black = m;
  }

  return (
    <div
      className={cn(
        "flex flex-col overflow-y-auto rounded-xl border border-white/10 bg-[#0d1118]",
        className
      )}
    >
      {rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">
          Nenhum lance carregado ainda.
        </div>
      ) : (
        <div className="divide-y divide-white/[0.04]">
          {rows.map((row) => (
            <div key={row.moveNumber} className="grid grid-cols-[2.25rem_1fr_1fr] items-center text-sm">
              <span className="py-1.5 pl-2.5 font-mono text-xs text-slate-500">
                {row.moveNumber}.
              </span>

              {[row.white, row.black].map((m, i) => {
                if (!m) return <div key={i} className="py-1.5" />;
                const isActive = m.ply === currentPly;
                const meta = m.classification ? CLASSIFICATION_META[m.classification] : null;
                return (
                  <button
                    key={m.ply}
                    ref={isActive ? activeRef : undefined}
                    type="button"
                    onClick={() => onSelectPly(m.ply)}
                    className={cn(
                      "flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-left font-medium transition",
                      isActive
                        ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40"
                        : "text-slate-200 hover:bg-white/5"
                    )}
                  >
                    <span className="inline-flex items-center gap-1 font-mono text-xs sm:text-[13px]">
                      {m.san}
                      {m.isTurningPoint && (
                        <span
                          title="Ponto de virada da partida"
                          className="inline-flex items-center text-amber-400"
                        >
                          <Zap className="h-3 w-3 fill-amber-400" />
                        </span>
                      )}
                    </span>
                    {meta && m.classification !== "good" && m.classification !== "best" && (
                      <span
                        title={meta.label}
                        className={cn(
                          "rounded px-1 py-0.5 font-mono text-[10px] font-bold leading-none",
                          meta.bgClass,
                          meta.textClass
                        )}
                      >
                        {meta.symbol}
                      </span>
                    )}
                    {meta && m.classification === "best" && (
                      <span
                        title="Melhor lance"
                        className="font-mono text-[10px] text-emerald-400/80"
                      >
                        ★
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
