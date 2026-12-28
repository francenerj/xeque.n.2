export interface StoryLesson {
  id: string;
  kingdomId: string;
  order: number;
  title: string;
  durationLabel: string;
  concept: string;
  explanation: string;
  fen: string;
  orientation: "white" | "black";
  /** Sequência solução (1 ou mais lances UCI) */
  moves: string[];
  hint: string;
  xpReward: number;
  coinsReward: number;
}

export interface StoryKingdom {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  accentClass: string;
  lessons: StoryLesson[];
}

export const STORY_KINGDOMS: StoryKingdom[] = [
  {
    id: "reino-peoes",
    title: "Reino dos Peões",
    subtitle: "Fundamentos essenciais: promoção, centro e o primeiro xeque-mate.",
    badge: "Reino 1",
    accentClass: "from-emerald-950/70 to-[#10141d] border-emerald-500/30",
    lessons: [
      {
        id: "rp-promocao",
        kingdomId: "reino-peoes",
        order: 1,
        title: "A Coroa do Peão",
        durationLabel: "~1 min",
        concept: "Promoção",
        explanation:
          "Quando um peão cruza todo o tabuleiro e chega na última fileira, ele se transforma em outra peça — quase sempre uma Dama!",
        fen: "4k3/3P4/8/8/8/8/8/4K3 w - - 0 1",
        orientation: "white",
        moves: ["d7d8q"],
        hint: "Avance o peão de d7 até d8 e promova para Dama.",
        xpReward: 20,
        coinsReward: 15,
      },
      {
        id: "rp-mate-pastor",
        kingdomId: "reino-peoes",
        order: 2,
        title: "A Fraqueza de f7",
        durationLabel: "~2 min",
        concept: "Mate em 1",
        explanation:
          "No começo da partida, a casa f7 (ou f2 para as Brancas) é protegida apenas pelo rei. Atacá-la com Dama + Bispo cria ameaças mortais.",
        fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
        orientation: "white",
        moves: ["h5f7"],
        hint: "Capture em f7 com a Dama apoiada pelo Bispo em c4.",
        xpReward: 25,
        coinsReward: 15,
      },
      {
        id: "rp-corredor",
        kingdomId: "reino-peoes",
        order: 3,
        title: "Mate do Corredor",
        durationLabel: "~2 min",
        concept: "Mate na 8ª fileira",
        explanation:
          "Peões protegendo o rei roque podem virar uma armadilha se não houver uma casa de respiro (luft). Infiltre a última fileira!",
        fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
        orientation: "white",
        moves: ["d1d8"],
        hint: "Leve a Torre até a casa d8.",
        xpReward: 25,
        coinsReward: 20,
      },
    ],
  },
  {
    id: "floresta-cavalos",
    title: "Floresta dos Cavalos",
    subtitle: "Domine táticas traiçoeiras: garfo, cravada e mate afogado.",
    badge: "Reino 2",
    accentClass: "from-amber-950/60 to-[#10141d] border-amber-500/30",
    lessons: [
      {
        id: "fc-garfo",
        kingdomId: "floresta-cavalos",
        order: 1,
        title: "O Garfo Real",
        durationLabel: "~2 min",
        concept: "Garfo",
        explanation:
          "Um garfo acontece quando uma única peça ataca dois alvos ao mesmo tempo. Cavalos são mestres nisso porque saltam por cima de outras peças.",
        fen: "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1",
        orientation: "white",
        moves: ["d5c7"],
        hint: "Salte com o Cavalo para c7 dando xeque e atacando a Torre.",
        xpReward: 30,
        coinsReward: 20,
      },
      {
        id: "fc-cravada",
        kingdomId: "floresta-cavalos",
        order: 2,
        title: "A Cravada Absoluta",
        durationLabel: "~2 min",
        concept: "Cravada",
        explanation:
          "Quando uma peça está alinhada na frente do próprio rei, ela é proibida de sair da linha — use isso para ganhar material decisivo.",
        fen: "4k3/4q3/8/8/8/8/4R3/4K3 w - - 0 1",
        orientation: "white",
        moves: ["e2e7"],
        hint: "A Dama preta não pode escapar da coluna e.",
        xpReward: 30,
        coinsReward: 20,
      },
      {
        id: "fc-fried-liver",
        kingdomId: "floresta-cavalos",
        order: 3,
        title: "Ataque em f7",
        durationLabel: "~2 min",
        concept: "Garfo de Dama e Torre",
        explanation:
          "Quando o adversário joga distraído e permite o salto do cavalo para f7, você pode dar um garfo entre Dama e Torre.",
        fen: "r1bqkb1r/pppp1pp1/2n2n1p/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R w KQkq - 0 5",
        orientation: "white",
        moves: ["g5f7"],
        hint: "Capture o peão em f7 com o Cavalo.",
        xpReward: 35,
        coinsReward: 25,
      },
    ],
  },
  {
    id: "castelo-finais",
    title: "Castelo dos Finais",
    subtitle: "Converta vantagens em vitórias limpas com Torres, Damas e Raios-X.",
    badge: "Reino 3",
    accentClass: "from-cyan-950/60 to-[#10141d] border-cyan-500/30",
    lessons: [
      {
        id: "cf-raio-x",
        kingdomId: "castelo-finais",
        order: 1,
        title: "Golpe de Raio-X",
        durationLabel: "~2 min",
        concept: "Raio-X",
        explanation:
          "No raio-X, uma peça ataca uma casa ou outra peça através de uma peça inimiga. Aqui a Dama força a entrada final com xeque.",
        fen: "r3k3/8/8/8/8/8/4Q3/4R1K1 w - - 0 1",
        orientation: "white",
        moves: ["e2e8"],
        hint: "Desloque a Dama dando xeque direto no rei em e8.",
        xpReward: 35,
        coinsReward: 25,
      },
      {
        id: "cf-escada",
        kingdomId: "castelo-finais",
        order: 2,
        title: "Mate de Dama e Torre",
        durationLabel: "~2 min",
        concept: "Coordenação",
        explanation:
          "Dama e Torre combinadas cercam o rei adversário na borda do tabuleiro. Certifique-se de que a Dama chegue protegida!",
        fen: "6k1/8/8/8/8/8/1Q4R1/6K1 w - - 0 1",
        orientation: "white",
        moves: ["b2g7"],
        hint: "Aproxime a Dama de g7 com suporte da Torre em g2.",
        xpReward: 40,
        coinsReward: 30,
      },
      {
        id: "cf-desvio",
        kingdomId: "castelo-finais",
        order: 3,
        title: "Sacrifício de Desvio",
        durationLabel: "~3 min",
        concept: "Desvio",
        explanation:
          "Às vezes a peça que protege o mate pode ser desviada com um sacrifício brilhante. Primeiro dê xeque com a Dama!",
        fen: "3r2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1",
        orientation: "white",
        moves: ["e2e8", "d8e8", "e1e8"],
        hint: "Troque a Dama em e8 para tirar a Torre preta da defesa e finalize com mate!",
        xpReward: 50,
        coinsReward: 40,
      },
    ],
  },
];
