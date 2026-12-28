export interface OpeningLine {
  id: string;
  name: string;
  eco: string;
  color: "w" | "b";
  difficulty: "Iniciante" | "Intermediário" | "Avançado";
  summary: string;
  /** Lances completos em UCI a partir da posição inicial */
  movesUci: string[];
  movesSan: string[];
  keyIdea: string;
}

export interface TrapDefinition {
  id: string;
  name: string;
  subtitle: string;
  /** FEN do momento crítico da armadilha (modo Aplicar) */
  apply: {
    fen: string;
    playerColor: "w" | "b";
    movesUci: string[];
    explanation: string;
    hint: string;
  };
  /** FEN onde o adversário tenta aplicar a armadilha (modo Se Defender) */
  defend: {
    fen: string;
    playerColor: "w" | "b";
    movesUci: string[];
    explanation: string;
    hint: string;
  };
}

export const OPENING_LINES: OpeningLine[] = [
  {
    id: "italiana",
    name: "Abertura Italiana",
    eco: "C50",
    color: "w",
    difficulty: "Iniciante",
    summary: "Desenvolvimento rápido mirando o ponto fraco f7 e preparando o roque curto.",
    movesUci: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5"],
    movesSan: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"],
    keyIdea: "Controle central rápido e pressão constante sobre f7.",
  },
  {
    id: "siciliana-aberta",
    name: "Defesa Siciliana",
    eco: "B20",
    color: "b",
    difficulty: "Intermediário",
    summary: "A resposta mais agressiva contra 1. e4, lutando assimetricamente pelo centro.",
    movesUci: ["e2e4", "c7c5", "g1f3", "d7d6", "d2d4", "c5d4", "f3d4", "g8f6"],
    movesSan: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6"],
    keyIdea: "Trocar o peão lateral c5 pelo peão central d4 e criar contra-jogo na coluna c.",
  },
  {
    id: "gambito-dama",
    name: "Gambito da Dama Recusado",
    eco: "D30",
    color: "w",
    difficulty: "Iniciante",
    summary: "Clássico posicional que oferece o peão c4 para dominar o centro com d4 e e4.",
    movesUci: ["d2d4", "d7d5", "c2c4", "e7e6", "b1c3", "g8f6"],
    movesSan: ["d4", "d5", "c4", "e6", "Nc3", "Nf6"],
    keyIdea: "Pressionar d5 com c4 e Nc3 mantendo estrutura sólida.",
  },
  {
    id: "ruy-lopez",
    name: "Abertura Espanhola (Ruy Lopez)",
    eco: "C60",
    color: "w",
    difficulty: "Intermediário",
    summary: "Um dos pilares estratégicos do xadrez clássico, pressionando o defensor de e5.",
    movesUci: ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5", "a7a6", "b5a4", "g8f6"],
    movesSan: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6"],
    keyIdea: "Minar indiretamente o peão de e5 enquanto desenvolve suavemente.",
  },
  {
    id: "francesa",
    name: "Defesa Francesa",
    eco: "C00",
    color: "b",
    difficulty: "Intermediário",
    summary: "Sólida e contra-atacante: prepara d5 para desafiar o centro de Brancas.",
    movesUci: ["e2e4", "e7e6", "d2d4", "d7d5", "b1c3", "g8f6"],
    movesSan: ["e4", "e6", "d4", "d5", "Nc3", "Nf6"],
    keyIdea: "Manter e6 sólido e golpear o centro branco com ...c5 ou ...dxe4.",
  },
  {
    id: "caro-kann",
    name: "Defesa Caro-Kann",
    eco: "B10",
    color: "b",
    difficulty: "Iniciante",
    summary: "Combina a solidez da Francesa mantendo o bispo de casas claras livre.",
    movesUci: ["e2e4", "c7c6", "d2d4", "d7d5", "b1c3", "d5e4", "c3e4", "c8f5"],
    movesSan: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5"],
    keyIdea: "Desenvolver o bispo em f5 antes de fechar com e6.",
  },
];

export const CLASSIC_TRAPS: TrapDefinition[] = [
  {
    id: "mate-pastor",
    name: "Mate do Pastor",
    subtitle: "A armadilha mais famosa do xadrez para iniciantes (4 lances).",
    apply: {
      fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      playerColor: "w",
      movesUci: ["h5f7"],
      explanation: "O adversário jogou ...Nf6 esquecendo f7. A Dama aplica mate imediato!",
      hint: "Capture o peão em f7 com a Dama.",
    },
    defend: {
      fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
      playerColor: "b",
      movesUci: ["g7g6"],
      explanation: "Avançar g6 bloqueia o ataque da Dama em f7 e ainda ganha tempo atacando-a!",
      hint: "Empurre o peão g7 para bloquear a ameaça em f7 e atacar a dama.",
    },
  },
  {
    id: "armadilha-legal",
    name: "Armadilha de Légal",
    subtitle: "Sacrifício brilhante de dama quando o bispo crava o cavalo.",
    apply: {
      fen: "rn1qkbnr/ppp2ppp/3p4/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5",
      playerColor: "w",
      movesUci: ["f3e5", "g4d1", "c4f7", "e8e7", "c3d5"],
      explanation:
        "Mesmo entregando a Dama em d1, o golpe Bxf7+ seguido de Nd5# é um dos mates mais bonitos da história!",
      hint: "Comece capturando o peão central em e5 com o cavalo de f3.",
    },
    defend: {
      fen: "rn1qkbnr/ppp2ppp/3p4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5",
      playerColor: "b",
      movesUci: ["d6e5"],
      explanation:
        "Nunca seja ganancioso capturando a dama! Capturar o cavalo com d6xe5 mantém as Pretas ganhas.",
      hint: "Recuse a dama e recapture o cavalo em e5 com o peão.",
    },
  },
  {
    id: "gambito-englund",
    name: "Gambito Englund",
    subtitle: "Pegadinha venenosa contra 1. d4 que busca mate no corredor.",
    apply: {
      fen: "r1b1kbnr/pppp1ppp/2n5/8/4q3/5N2/PPP1BPPP/RNBQK2R b KQkq - 0 5",
      playerColor: "b",
      movesUci: ["e4b4"],
      explanation: "Com ...Qb4+ (ou ...Bb4+), o rei branco perde o conforto e o peão b2 fica sob pressão!",
      hint: "Dê xeque com a Dama em b4.",
    },
    defend: {
      fen: "rnbqkbnr/pppp1ppp/8/4p3/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2",
      playerColor: "w",
      movesUci: ["d4e5"],
      explanation:
        "Aceite o peão central com calma! 2. dxe5 seguido de Nf3 mantém as Brancas com vantagem clara.",
      hint: "Capture o peão oferecido em e5.",
    },
  },
  {
    id: "fried-liver",
    name: "Ataque do Fígado Frito",
    subtitle: "A clássica invasão em f7 na Defesa dos Dois Cavalos.",
    apply: {
      fen: "r1bqkb1r/pppp1pp1/2n2n1p/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R w KQkq - 0 5",
      playerColor: "w",
      movesUci: ["g5f7"],
      explanation:
        "4... h6?? permitiu 5. Nxf7! Um garfo duplo em Dama e Torre com vantagem esmagadora.",
      hint: "Salte com o cavalo de g5 para f7!",
    },
    defend: {
      fen: "r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4",
      playerColor: "b",
      movesUci: ["d7d5"],
      explanation:
        "A defesa correta contra 4. Ng5 é 4... d5!, interrompendo a diagonal do bispo c4 em f7.",
      hint: "Bloqueie a diagonal do bispo c4 empurrando o peão d.",
    },
  },
];
