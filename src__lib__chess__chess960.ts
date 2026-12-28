import { Chess, type Square } from "chess.js";

/**
 * Gera uma posição inicial válida de Xadrez 960 (Fischer Random):
 * - Bispos em cores opostas
 * - Rei posicionado entre as duas torres
 * - Simetria entre Brancas e Pretas
 */
export function generateChess960Position(): { fen: string; backRank: string; id: number } {
  const squares: Array<string | null> = Array(8).fill(null);

  // 1. Bispo em casa clara (índices ímpares: 1, 3, 5, 7 na fileira 1)
  const lightIdx = [1, 3, 5, 7][Math.floor(Math.random() * 4)];
  squares[lightIdx] = "b";

  // 2. Bispo em casa escura (índices pares: 0, 2, 4, 6 na fileira 1)
  const darkIdx = [0, 2, 4, 6][Math.floor(Math.random() * 4)];
  squares[darkIdx] = "b";

  const getEmpty = () =>
    squares.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);

  // 3. Dama
  const e1 = getEmpty();
  squares[e1[Math.floor(Math.random() * e1.length)]] = "q";

  // 4. Dois Cavalos
  const e2 = getEmpty();
  const n1 = e2[Math.floor(Math.random() * e2.length)];
  squares[n1] = "n";
  const e3 = getEmpty();
  const n2 = e3[Math.floor(Math.random() * e3.length)];
  squares[n2] = "n";

  // 5. Restam exatamente 3 casas: Torre, Rei, Torre (nessa ordem!)
  const [r1, k, r2] = getEmpty();
  squares[r1] = "r";
  squares[k] = "k";
  squares[r2] = "r";

  const blackRank = squares.join("");
  const whiteRank = blackRank.toUpperCase();
  const fen = `${blackRank}/pppppppp/8/8/8/8/PPPPPPPP/${whiteRank} w - - 0 1`;

  // Gera um código numérico determinístico curto para exibição
  let id = 0;
  for (let i = 0; i < blackRank.length; i++) {
    id = (id * 31 + blackRank.charCodeAt(i)) % 960;
  }

  return { fen, backRank: whiteRank, id };
}

/**
 * Calcula o conjunto de casas visíveis para uma cor no modo Xadrez Neblina (Fog of War):
 * - Todas as casas ocupadas pelas próprias peças
 * - Todas as casas para onde suas peças podem se mover legalmente (ou capturar)
 * - Casas diagonais à frente dos peões (mesmo vazias)
 */
export function computeVisibleSquares(fen: string, color: "w" | "b"): Set<string> {
  const visible = new Set<string>();
  try {
    const chess = new Chess(fen);
    const board = chess.board();
    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];

    for (const row of board) {
      for (const piece of row) {
        if (!piece || piece.color !== color) continue;
        visible.add(piece.square);

        // Visão de peões (avanço + capturas diagonais mesmo vazias)
        if (piece.type === "p") {
          const dir = color === "w" ? 1 : -1;
          const fileIdx = files.indexOf(piece.square[0]);
          const rank = Number(piece.square[1]);
          const nextRank = rank + dir;
          if (nextRank >= 1 && nextRank <= 8) {
            visible.add(`${files[fileIdx]}${nextRank}`);
            if (fileIdx > 0) visible.add(`${files[fileIdx - 1]}${nextRank}`);
            if (fileIdx < 7) visible.add(`${files[fileIdx + 1]}${nextRank}`);
            // Avanço duplo na casa inicial
            if ((color === "w" && rank === 2) || (color === "b" && rank === 7)) {
              const blocked = chess.get(`${files[fileIdx]}${nextRank}` as Square);
              if (!blocked) visible.add(`${files[fileIdx]}${rank + dir * 2}`);
            }
          }
          continue;
        }

        // Para outras peças, calcula todos os lances pseudo-legais trocando o turno para `color`
        const parts = fen.split(" ");
        parts[1] = color;
        try {
          const sideView = new Chess(parts.join(" "));
          const moves = sideView.moves({ square: piece.square, verbose: true });
          for (const m of moves) {
            visible.add(m.to);
          }
        } catch {
          // Fallback silencioso se o rei inimigo não estiver no turno
        }
      }
    }
  } catch {
    // Fallback
  }
  return visible;
}

export const HILL_SQUARES = new Set(["d4", "e4", "d5", "e5"]);
