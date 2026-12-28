import type {
  BucketStat,
  CrossPlatformRadar,
  GameSpeed,
  NormalizedExternalGame,
  OpeningStat,
  OpponentScoutReport,
} from "@/types/integrations";

const SPEED_LABELS: Record<GameSpeed, string> = {
  bullet: "Bullet",
  blitz: "Blitz",
  rapid: "Rápida",
  classical: "Clássica",
  daily: "Diária",
  other: "Outra",
};

const PERIOD_LABELS: Record<string, string> = {
  madrugada: "Madrugada (00h–05h)",
  manha: "Manhã (06h–11h)",
  tarde: "Tarde (12h–17h)",
  noite: "Noite (18h–23h)",
};

function getPeriodKey(hour: number): string {
  if (hour < 6) return "madrugada";
  if (hour < 12) return "manha";
  if (hour < 18) return "tarde";
  return "noite";
}

function finalizeBuckets(map: Map<string, { label: string; wins: number; draws: number; losses: number }>): BucketStat[] {
  return Array.from(map.entries())
    .map(([key, v]) => {
      const games = v.wins + v.draws + v.losses;
      return {
        key,
        label: v.label,
        games,
        wins: v.wins,
        draws: v.draws,
        losses: v.losses,
        winRate: games > 0 ? Math.round((v.wins / games) * 100) : 0,
      };
    })
    .filter((b) => b.games > 0);
}

function buildOpeningStats(games: NormalizedExternalGame[]): OpeningStat[] {
  const total = games.length;
  if (total === 0) return [];

  const map = new Map<
    string,
    { name: string; eco: string | null; wins: number; draws: number; losses: number; w: number; b: number }
  >();

  for (const g of games) {
    // Agrupa pela família principal da abertura (antes de ":") para estatística mais limpa
    const familyName = g.openingName.split(":")[0].trim() || g.openingName;
    const key = familyName.toLowerCase();
    const cur = map.get(key) ?? {
      name: familyName,
      eco: g.eco,
      wins: 0,
      draws: 0,
      losses: 0,
      w: 0,
      b: 0,
    };
    if (g.outcome === "win") cur.wins++;
    else if (g.outcome === "draw") cur.draws++;
    else cur.losses++;
    if (g.userColor === "w") cur.w++;
    else cur.b++;
    if (!cur.eco && g.eco) cur.eco = g.eco;
    map.set(key, cur);
  }

  return Array.from(map.values())
    .map((o) => {
      const count = o.wins + o.draws + o.losses;
      return {
        name: o.name,
        eco: o.eco,
        games: count,
        wins: o.wins,
        draws: o.draws,
        losses: o.losses,
        winRate: Math.round((o.wins / count) * 100),
        choicePercent: Math.round((count / total) * 100),
        colorSplit: { white: o.w, black: o.b },
      };
    })
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate);
}

export function computeCrossPlatformRadar(games: NormalizedExternalGame[]): CrossPlatformRadar {
  let wins = 0;
  let draws = 0;
  let losses = 0;

  const platformMap = new Map<string, { label: string; wins: number; draws: number; losses: number }>([
    ["lichess", { label: "Lichess", wins: 0, draws: 0, losses: 0 }],
    ["chesscom", { label: "Chess.com", wins: 0, draws: 0, losses: 0 }],
  ]);

  const colorMap = new Map<string, { label: string; wins: number; draws: number; losses: number }>([
    ["w", { label: "Brancas", wins: 0, draws: 0, losses: 0 }],
    ["b", { label: "Pretas", wins: 0, draws: 0, losses: 0 }],
  ]);

  const speedMap = new Map<string, { label: string; wins: number; draws: number; losses: number }>();

  const periodMap = new Map<string, { label: string; wins: number; draws: number; losses: number }>([
    ["manha", { label: PERIOD_LABELS.manha, wins: 0, draws: 0, losses: 0 }],
    ["tarde", { label: PERIOD_LABELS.tarde, wins: 0, draws: 0, losses: 0 }],
    ["noite", { label: PERIOD_LABELS.noite, wins: 0, draws: 0, losses: 0 }],
    ["madrugada", { label: PERIOD_LABELS.madrugada, wins: 0, draws: 0, losses: 0 }],
  ]);

  const hourBins = Array.from({ length: 24 }, (_, hour) => ({ hour, games: 0, wins: 0, winRate: 0 }));

  for (const g of games) {
    if (g.outcome === "win") wins++;
    else if (g.outcome === "draw") draws++;
    else losses++;

    const apply = (bucket: { wins: number; draws: number; losses: number }) => {
      if (g.outcome === "win") bucket.wins++;
      else if (g.outcome === "draw") bucket.draws++;
      else bucket.losses++;
    };

    const pBucket = platformMap.get(g.source);
    if (pBucket) apply(pBucket);

    const cBucket = colorMap.get(g.userColor);
    if (cBucket) apply(cBucket);

    const sKey = g.speed;
    const sBucket = speedMap.get(sKey) ?? { label: SPEED_LABELS[sKey], wins: 0, draws: 0, losses: 0 };
    apply(sBucket);
    speedMap.set(sKey, sBucket);

    const date = new Date(g.playedAt);
    const hour = Number.isNaN(date.getTime()) ? 12 : date.getHours();
    const perBucket = periodMap.get(getPeriodKey(hour));
    if (perBucket) apply(perBucket);

    hourBins[hour].games++;
    if (g.outcome === "win") hourBins[hour].wins++;
  }

  for (const bin of hourBins) {
    bin.winRate = bin.games > 0 ? Math.round((bin.wins / bin.games) * 100) : 0;
  }

  const byPeriod = finalizeBuckets(periodMap);
  const eligiblePeriods = byPeriod.filter((p) => p.games >= 2);
  const sortedPeriods = [...(eligiblePeriods.length > 0 ? eligiblePeriods : byPeriod)].sort(
    (a, b) => b.winRate - a.winRate
  );

  const whiteGames = games.filter((g) => g.userColor === "w");
  const blackGames = games.filter((g) => g.userColor === "b");

  return {
    totalGames: games.length,
    wins,
    draws,
    losses,
    winRate: games.length > 0 ? Math.round((wins / games.length) * 100) : 0,
    byPlatform: finalizeBuckets(platformMap),
    byColor: finalizeBuckets(colorMap),
    bySpeed: finalizeBuckets(speedMap).sort((a, b) => b.games - a.games),
    byPeriod,
    byHour: hourBins,
    bestPeriod: sortedPeriods[0] ?? null,
    worstPeriod: sortedPeriods.length > 1 ? sortedPeriods[sortedPeriods.length - 1] : null,
    topOpenings: buildOpeningStats(games).slice(0, 12),
    whiteOpenings: buildOpeningStats(whiteGames).slice(0, 6),
    blackOpenings: buildOpeningStats(blackGames).slice(0, 6),
  };
}

export function buildOpponentScoutReport(
  username: string,
  games: NormalizedExternalGame[]
): OpponentScoutReport {
  const radar = computeCrossPlatformRadar(games);
  const total = games.length;

  let quickLossCount = 0;
  let timeoutLossCount = 0;
  let resignLossCount = 0;

  for (const g of games) {
    if (g.outcome === "loss") {
      if (g.moveCount > 0 && g.moveCount <= 20) quickLossCount++;
      const t = (g.termination || "").toLowerCase();
      if (t.includes("timeout") || t.includes("time")) timeoutLossCount++;
      if (t.includes("resign")) resignLossCount++;
    }
  }

  const weakOpenings = [...radar.topOpenings]
    .filter((o) => o.games >= 2 && o.winRate <= 40)
    .sort((a, b) => a.winRate - b.winRate || b.games - a.games)
    .slice(0, 4);

  const insights: string[] = [];
  if (radar.whiteOpenings[0]) {
    const o = radar.whiteOpenings[0];
    insights.push(
      `De Brancas, prefere ${o.name} (${o.choicePercent}% das partidas, ${o.winRate}% de vitórias).`
    );
  }
  if (radar.blackOpenings[0]) {
    const o = radar.blackOpenings[0];
    insights.push(
      `De Pretas, costuma responder com ${o.name} (${o.choicePercent}% das vezes, ${o.winRate}% de vitórias).`
    );
  }
  if (weakOpenings[0]) {
    insights.push(
      `Ponto fraco provável: contra/na ${weakOpenings[0].name} teve apenas ${weakOpenings[0].winRate}% de vitórias em ${weakOpenings[0].games} jogos.`
    );
  }
  if (radar.losses > 0 && timeoutLossCount / radar.losses >= 0.25) {
    insights.push(
      `Tendência ao apuro de tempo: ${timeoutLossCount} de ${radar.losses} derrotas foram no relógio — mantenha posições complexas!`
    );
  }
  if (total > 0 && quickLossCount >= 2) {
    insights.push(
      `Sofreu ${quickLossCount} derrotas rápidas (até o lance 20) nas partidas analisadas — pressione na abertura.`
    );
  }
  if (insights.length === 0 && total > 0) {
    insights.push("Oponente equilibrado na amostra recente. Foque nas aberturas que você domina melhor.");
  }

  return {
    username,
    totalGames: total,
    overallWinRate: radar.winRate,
    wins: radar.wins,
    draws: radar.draws,
    losses: radar.losses,
    favoriteSpeed: radar.bySpeed[0] ?? null,
    whiteTopOpenings: radar.whiteOpenings.slice(0, 5),
    blackTopOpenings: radar.blackOpenings.slice(0, 5),
    weakOpenings,
    quickLossCount,
    quickLossRate: radar.losses > 0 ? Math.round((quickLossCount / radar.losses) * 100) : 0,
    timeoutLossCount,
    resignLossCount,
    insights,
  };
}

export function formatRelativeTimePT(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const min = Math.floor(diffMs / 60000);
    if (min < 1) return "agora";
    if (min < 60) return `há ${min} min`;
    const hours = Math.floor(min / 60);
    if (hours < 24) return `há ${hours}h`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `há ${days}d`;
    return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(iso));
  } catch {
    return "";
  }
}
