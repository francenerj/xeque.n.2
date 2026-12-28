export type BotPersonalityId = "capivara" | "agressivo" | "muro" | "chefe";

export interface BotDefinition {
  id: BotPersonalityId;
  name: string;
  title: string;
  ratingLabel: string;
  description: string;
  accentClass: string;
  badgeClass: string;
  avatarEmoji: string;
  depth: number;
  /** Chance de cometer erro proposital (0..1) */
  blunderChance: number;
  /** Estilo de desempate/seleção */
  style: "random_friendly" | "aggressive" | "solid" | "master";
  coinReward: number;
  xpReward: number;
  lines: {
    greeting: string[];
    playerGood: string[];
    playerCheck: string[];
    botCapture: string[];
    botWin: string[];
    botLose: string[];
    draw: string[];
  };
}

export const BOT_ROSTER: BotDefinition[] = [
  {
    id: "capivara",
    name: "O Capivara",
    title: "Iniciante Simpático",
    ratingLabel: "~650 Elo",
    description: "Adora mover peões da borda, deixa peças penduradas e ri das próprias gafes.",
    accentClass: "border-emerald-500/35 from-emerald-950/50 to-[#10141d]",
    badgeClass: "bg-emerald-500/20 text-emerald-300",
    avatarEmoji: "🦫",
    depth: 1,
    blunderChance: 0.52,
    style: "random_friendly",
    coinReward: 25,
    xpReward: 30,
    lines: {
      greeting: ["Eita, boa sorte! Só não repara se eu esquecer a dama solta."],
      playerGood: ["Opa, esse lance aí não tava no meu manual não..."],
      playerCheck: ["Ai! Meu rei quase derrubou o café!", "Calma, sem pressa, tô respirando!"],
      botCapture: ["Opa, achei uma peça dando sopa aqui!"],
      botWin: ["NEM EU ACREDITEI! Revanche?"],
      botLose: ["Parabéns! Vou ali estudar o Mate do Pastor e já volto."],
      draw: ["Empate! Acho que a gente tá evoluindo, né?"],
    },
  },
  {
    id: "agressivo",
    name: "O Agressivo",
    title: "Maníaco do Ataque",
    ratingLabel: "~1250 Elo",
    description: "Prioriza xeques, capturas e sacrifícios malucos. Defesa é para os fracos!",
    accentClass: "border-orange-500/35 from-orange-950/50 to-[#10141d]",
    badgeClass: "bg-orange-500/20 text-orange-300",
    avatarEmoji: "🔥",
    depth: 4,
    blunderChance: 0.16,
    style: "aggressive",
    coinReward: 40,
    xpReward: 45,
    lines: {
      greeting: ["Esquece o roque, hoje vai sair faísca no centro!"],
      playerGood: ["Defendeu bem... mas o ataque ainda não acabou!"],
      playerCheck: ["Boa tentativa, mas contra-ataque é minha especialidade!"],
      botCapture: ["Toma! Um sacrifício ou uma captura nunca é demais!"],
      botWin: ["Falei que o rei no centro não sobrevive!"],
      botLose: ["Respeito! Você segurou minha tempestade e contra-atacou bonito."],
      draw: ["Sobreviveu ao incêndio! Na próxima eu sacrifico duas torres."],
    },
  },
  {
    id: "muro",
    name: "O Muro de Pedra",
    title: "Fortaleza Posicional",
    ratingLabel: "~1550 Elo",
    description: "Busca trocas, mantém estrutura sólida e espera pacientemente seu primeiro erro.",
    accentClass: "border-slate-400/35 from-slate-800/50 to-[#10141d]",
    badgeClass: "bg-slate-500/25 text-slate-200",
    avatarEmoji: "🧱",
    depth: 7,
    blunderChance: 0.05,
    style: "solid",
    coinReward: 60,
    xpReward: 70,
    lines: {
      greeting: ["Sem pressa. Troco as damas se puder e ganho no final."],
      playerGood: ["Sólido. Gosto de adversários pacientes."],
      playerCheck: ["Interessante, mas minhas casas estão todas cobertas."],
      botCapture: ["Menos uma peça no tabuleiro. Mais perto do final técnico."],
      botWin: ["Paciência vence a pressa. Estrutura intacta até o fim."],
      botLose: ["Você rachou a muralha. Partida realmente bem jogada."],
      draw: ["Um empate limpo é quase uma obra de arte."],
    },
  },
  {
    id: "chefe",
    name: "Chefe Final",
    title: "Mestre Irônico",
    ratingLabel: "~2150 Elo",
    description: "Stockfish afiado no navegador. Não perdoa imprecisões e comenta com ironia.",
    accentClass: "border-cyan-400/40 from-cyan-950/50 to-[#10141d]",
    badgeClass: "bg-cyan-500/20 text-cyan-300",
    avatarEmoji: "👑",
    depth: 12,
    blunderChance: 0,
    style: "master",
    coinReward: 120,
    xpReward: 150,
    lines: {
      greeting: ["Tem certeza? Até o Stockfish me respeita quando estou focado."],
      playerGood: ["Hmm, lance decente. Alguém estudou hoje."],
      playerCheck: ["Que fofo. Meu rei nem piscou."],
      botCapture: ["Obrigado pela doação. Aceito no PIX também."],
      botWin: ["Previsível. Recomendo voltar ao Reino dos Peões antes da revanche."],
      botLose: ["Impossível... vou checar se não deixei o modo Capivara ligado."],
      draw: ["Empatar comigo já é troféu. Guarde o print!"],
    },
  },
];

export function pickRandomLine(lines: string[]): string {
  return lines[Math.floor(Math.random() * lines.length)] ?? "";
}
