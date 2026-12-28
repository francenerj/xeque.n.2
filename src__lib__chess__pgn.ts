import { Chess } from "chess.js";
import type { ParsedPgn } from "@/types/chess";

export interface SamplePgn {
  id: string;
  title: string;
  subtitle: string;
  pgn: string;
}

export const SAMPLE_PGNS: SamplePgn[] = [
  {
    id: "capivarada-italiana",
    title: "Clássico da Italiana (com Capivarada)",
    subtitle: "Perfeito para testar detecção de ?? e ponto de virada",
    pgn: `[Event "Xeque2 Demo — Partida Rápida"]
[Site "Xeque2.com.br"]
[White "CapivaraReal"]
[Black "TaticoBR"]
[Result "1-0"]
[Opening "Abertura Italiana"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Bc5 5. O-O d6 6. Nc3 O-O 7. Bg5 h6 8. Bh4 g5 9. Bg3 Bg4 10. h3 Bh5 11. Nd5 Nd4 12. c3 Nxf3+ 13. gxf3 c6 14. Ne3 Qd7 15. Kg2 Bg6 16. Rh1 Nh5 17. Ng4 Kg7 18. d4 exd4 19. cxd4 Bb6 20. Qd2 f5 21. exf5 Bxf5 22. Rae1 Rae8 23. Ne3 Nf4+ 24. Bxf4 gxf4 25. Nxf5+ Qxf5 26. Rhg1 Kh8 27. Kh2 d5 28. Bd3 Qf6 29. Rg6 Qh4 30. Reg1 Bxd4 31. R1g4 Qxf2+ 32. Qxf2 Bxf2 33. Rxh6#`,
  },
  {
    id: "mate-pastor",
    title: "Mate do Pastor (4 lances)",
    subtitle: "Um clássico erro de abertura que todo iniciante precisa conhecer",
    pgn: `[Event "Xeque2 Demo — Mate Rápido"]
[Site "Xeque2.com.br"]
[White "Atacante"]
[Black "Iniciante"]
[Result "1-0"]

1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#`,
  },
  {
    id: "escandinava-tatica",
    title: "Miniatura da Escandinava",
    subtitle: "Desenvolvimento rápido punindo lances precipitados",
    pgn: `[Event "Xeque2 Demo — Blitz"]
[Site "Xeque2.com.br"]
[White "MestreDoBairro"]
[Black "Escandinavo99"]
[Result "1-0"]

1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 Bg4 6. h3 Bh5 7. g4 Bg6 8. Ne5 c6 9. h4 Nbd7 10. Nc4 Qc7 11. h5 Be4 12. Nxe4 Nxe4 13. Qf3 Nd6 14. Bf4`,
  },
];

export function parsePgnSafe(rawPgn: string): ParsedPgn {
  const trimmed = rawPgn.trim();
  if (!trimmed) {
    return {
      headers: {},
      initialFen: new Chess().fen(),
      positions: [],
      error: "Cole um PGN válido antes de analisar.",
    };
  }

  try {
    const loader = new Chess();
    loader.loadPgn(trimmed, { strict: false });

    const headersRaw = loader.getHeaders();
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(headersRaw)) {
      if (v !== undefined && v !== null) headers[k] = String(v);
    }

    const history = loader.history({ verbose: true });
    if (history.length === 0) {
      return {
        headers,
        initialFen: loader.fen(),
        positions: [],
        error: "Nenhum lance encontrado no PGN informado.",
      };
    }

    const startFen = headers.FEN ? headers.FEN : new Chess().fen();
    const replay = new Chess(startFen);

    const positions: ParsedPgn["positions"] = [];
    for (let i = 0; i < history.length; i++) {
      const h = history[i];
      const fenBefore = replay.fen();
      const move = replay.move(h.san);
      if (!move) {
        return {
          headers,
          initialFen: startFen,
          positions: [],
          error: `Lance inválido detectado na sequência (${h.san}).`,
        };
      }
      positions.push({
        ply: i + 1,
        moveNumber: Math.floor(i / 2) + 1,
        color: move.color,
        san: move.san,
        uci: `${move.from}${move.to}${move.promotion ?? ""}`,
        from: move.from,
        to: move.to,
        fenBefore,
        fenAfter: replay.fen(),
      });
    }

    return {
      headers,
      initialFen: startFen,
      positions,
      error: null,
    };
  } catch (err) {
    return {
      headers: {},
      initialFen: new Chess().fen(),
      positions: [],
      error:
        err instanceof Error
          ? `Não foi possível ler o PGN: ${err.message}`
          : "Formato de PGN inválido.",
    };
  }
}

export function extractPgnMetadata(headers: Record<string, string>) {
  return {
    white: headers.White || "Brancas",
    black: headers.Black || "Pretas",
    result: headers.Result || "*",
    opening: headers.Opening || null,
    eco: headers.ECO || null,
    timeControl: headers.TimeControl || null,
    date: headers.Date || null,
  };
}
