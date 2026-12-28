"use client";

import { cpToWhiteWinPercent, formatEvalLabel, scoreToEffectiveCp } from "@/lib/chess/analysis";
import type { AnalyzedMove } from "@/types/chess";

interface EvalChartProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

/** Gráfico SVG responsivo da evolução da vantagem (estilo Lichess / Chess.com) */
export function EvalChart({ moves, currentPly, onSelectPly }: EvalChartProps) {
  if (moves.length === 0) return null;

  const width = 600;
  const height = 96;
  const padY = 6;
  const usableH = height - padY * 2;

  const points: Array<{ ply: number; y: number; x: number; isTurning: boolean; label: string }> =
    moves.map((m, idx) => {
      const winW = cpToWhiteWinPercent(scoreToEffectiveCp(m.evalAfter));
      const x = moves.length === 1 ? width / 2 : (idx / (moves.length - 1)) * width;
      const y = padY + ((100 - winW) / 100) * usableH;
      return {
        ply: m.ply,
        x,
        y,
        isTurning: m.isTurningPoint,
        label: `${m.moveNumber}.${m.color === "b" ? ".." : ""} ${m.san} (${formatEvalLabel(m.evalAfter)})`,
      };
    });

  const midY = height / 2;
  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const activePoint = points.find((p) => p.ply === currentPly);

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1118] p-3">
      <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
        <span className="font-semibold text-slate-300">Gráfico de Avaliação</span>
        <span>Clique para pular para o lance</span>
      </div>
      <div className="relative h-24 w-full overflow-hidden rounded-lg bg-[#161c28]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="h-full w-full cursor-pointer"
          role="img"
          aria-label="Gráfico de vantagem ao longo da partida"
        >
          {/* Área das Brancas */}
          <path d={areaPath} fill="rgba(236, 241, 248, 0.9)" />
          {/* Linha de equilíbrio (0.0) */}
          <line
            x1="0"
            y1={midY}
            x2={width}
            y2={midY}
            stroke="rgba(16, 185, 129, 0.45)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          {/* Contorno */}
          <path d={linePath} fill="none" stroke="#10b981" strokeWidth="1.5" />

          {/* Zonas clicáveis por lance */}
          {points.map((p, idx) => {
            const sliceW = moves.length === 1 ? width : width / moves.length;
            const rectX = moves.length === 1 ? 0 : idx * sliceW;
            return (
              <rect
                key={p.ply}
                x={rectX}
                y={0}
                width={sliceW}
                height={height}
                fill="transparent"
                onClick={() => onSelectPly(p.ply)}
              >
                <title>{p.label}</title>
              </rect>
            );
          })}

          {/* Marcador do ponto de virada */}
          {points
            .filter((p) => p.isTurning)
            .map((p) => (
              <circle
                key={`tp-${p.ply}`}
                cx={p.x}
                cy={p.y}
                r="5"
                fill="#f59e0b"
                stroke="#090b10"
                strokeWidth="1.5"
              />
            ))}

          {/* Lance ativo */}
          {activePoint && (
            <line
              x1={activePoint.x}
              y1={0}
              x2={activePoint.x}
              y2={height}
              stroke="#22d3ee"
              strokeWidth="2"
            />
          )}
        </svg>
      </div>
    </div>
  );
}
