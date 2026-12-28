import type {
  ChessPlatform,
  GameOutcome,
  GameSpeed,
  NormalizedExternalGame,
  PlatformFetchResult,
} from "@/types/integrations";

const CACHE_PREFIX = "xeque2_ext_cache_v1:";
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

interface CachedPayload {
  timestamp: number;
  games: NormalizedExternalGame[];
}

function getCacheKey(platform: ChessPlatform, username: string, maxGames: number) {
  return `${CACHE_PREFIX}${platform}:${username.toLowerCase()}:${maxGames}`;
}

function readCache(key: string): NormalizedExternalGame[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPayload;
    if (Date.now() - parsed.timestamp > CACHE_TTL_MS) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed.games;
  } catch {
    return null;
  }
}

function writeCache(key: string, games: NormalizedExternalGame[]) {
  if (typeof window === "undefined") return;
  try {
    const payload: CachedPayload = { timestamp: Date.now(), games };
    sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignora limite de quota do sessionStorage
  }
}

function normalizeOpeningFromEcoUrl(ecoUrl?: string): { name: string; eco: string | null } {
  if (!ecoUrl) return { name: "Abertura desconhecida", eco: null };
  try {
    const parts = ecoUrl.split("/openings/");
    const slug = (parts[1] || ecoUrl.split("/").pop() || "").split("?")[0];
    if (!slug) return { name: "Abertura desconhecida", eco: null };
    const clean = slug
      .replace(/-\d+\..*$/, "")
      .replace(/-/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      name: clean ? clean.slice(0, 56) : "Abertura desconhecida",
      eco: null,
    };
  } catch {
    return { name: "Abertura desconhecida", eco: null };
  }
}

function extractPgnHeader(pgn: string, header: string): string | null {
  const match = pgn.match(new RegExp(`\\[${header}\\s+"([^"]*)"\\]`));
  return match ? match[1] : null;
}

function countMovesFromPgn(pgn: string): number {
  const body = pgn.replace(/\[[^\]]*\]/g, " ").replace(/\{[^}]*\}/g, " ");
  const moveNums = body.match(/\b\d+\./g);
  return moveNums ? moveNums.length : 0;
}

function mapChessComResult(rawResult: string | undefined): GameOutcome {
  if (!rawResult) return "draw";
  if (rawResult === "win") return "win";
  if (
    rawResult === "agreed" ||
    rawResult === "repetition" ||
    rawResult === "stalemate" ||
    rawResult === "insufficient" ||
    rawResult === "50move" ||
    rawResult === "timevsinsufficient"
  ) {
    return "draw";
  }
  return "loss";
}

function normalizeSpeed(raw?: string): GameSpeed {
  const s = (raw || "").toLowerCase();
  if (s === "ultrabullet" || s === "bullet") return "bullet";
  if (s === "blitz") return "blitz";
  if (s === "rapid") return "rapid";
  if (s === "classical") return "classical";
  if (s === "daily" || s === "correspondence") return "daily";
  return "other";
}

function sanitizeUsername(username: string): string {
  return username.trim().replace(/^@/, "").replace(/[^A-Za-z0-9_-]/g, "");
}

interface ChessComPlayer {
  username?: string;
  rating?: number;
  result?: string;
}

interface ChessComGame {
  url?: string;
  pgn?: string;
  time_control?: string;
  end_time?: number;
  time_class?: string;
  eco?: string;
  accuracies?: { white?: number; black?: number };
  white?: ChessComPlayer;
  black?: ChessComPlayer;
}

/**
 * Busca partidas públicas do Chess.com DIRETO do navegador do usuário (custo zero no servidor).
 */
export async function fetchChessComGames(
  rawUsername: string,
  options: { maxGames?: number; forceRefresh?: boolean } = {}
): Promise<PlatformFetchResult> {
  const username = sanitizeUsername(rawUsername);
  const maxGames = options.maxGames ?? 40;
  if (!username) {
    return { platform: "chesscom", username: "", games: [], error: "Informe um nick válido.", cached: false };
  }

  const cacheKey = getCacheKey("chesscom", username, maxGames);
  if (!options.forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached) {
      return { platform: "chesscom", username, games: cached, error: null, cached: true };
    }
  }

  try {
    const archivesRes = await fetch(
      `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`,
      { headers: { Accept: "application/json" } }
    );

    if (archivesRes.status === 404) {
      return {
        platform: "chesscom",
        username,
        games: [],
        error: `Usuário "${username}" não encontrado no Chess.com.`,
        cached: false,
      };
    }
    if (archivesRes.status === 429) {
      return {
        platform: "chesscom",
        username,
        games: [],
        error: "Limite temporário do Chess.com atingido. Aguarde alguns segundos e tente novamente.",
        cached: false,
      };
    }
    if (!archivesRes.ok) {
      return {
        platform: "chesscom",
        username,
        games: [],
        error: `Chess.com retornou erro ${archivesRes.status}.`,
        cached: false,
      };
    }

    const archivesData = (await archivesRes.json()) as { archives?: string[] };
    const archiveUrls = (archivesData.archives ?? []).slice(-3).reverse();
    if (archiveUrls.length === 0) {
      return { platform: "chesscom", username, games: [], error: null, cached: false };
    }

    const collected: NormalizedExternalGame[] = [];
    const targetLower = username.toLowerCase();

    for (const url of archiveUrls) {
      if (collected.length >= maxGames) break;
      const monthRes = await fetch(url, { headers: { Accept: "application/json" } });
      if (!monthRes.ok) continue;

      const monthData = (await monthRes.json()) as { games?: ChessComGame[] };
      const games = [...(monthData.games ?? [])].reverse();

      for (const g of games) {
        if (collected.length >= maxGames) break;
        if (!g.pgn) continue;

        const whiteName = g.white?.username || "Brancas";
        const blackName = g.black?.username || "Pretas";
        const isWhite = whiteName.toLowerCase() === targetLower;
        const userColor: "w" | "b" = isWhite ? "w" : "b";
        const userPlayer = isWhite ? g.white : g.black;
        const oppPlayer = isWhite ? g.black : g.white;

        const outcome = mapChessComResult(userPlayer?.result);
        const ecoHeader = extractPgnHeader(g.pgn, "ECO");
        const ecoUrlHeader = extractPgnHeader(g.pgn, "ECOUrl") || g.eco;
        const openingParsed = normalizeOpeningFromEcoUrl(ecoUrlHeader || undefined);
        const resultHeader = extractPgnHeader(g.pgn, "Result") || "*";
        const externalId = g.url?.split("/").pop() || `${g.end_time ?? Date.now()}-${whiteName}`;

        const rawTermination =
          outcome === "loss" ? userPlayer?.result || null : oppPlayer?.result || null;

        collected.push({
          id: `chesscom:${externalId}`,
          source: "chesscom",
          externalGameId: externalId,
          url: g.url ?? null,
          playedAt: g.end_time ? new Date(g.end_time * 1000).toISOString() : new Date().toISOString(),
          whitePlayer: whiteName,
          blackPlayer: blackName,
          whiteRating: g.white?.rating ?? null,
          blackRating: g.black?.rating ?? null,
          userColor,
          outcome,
          result: resultHeader,
          termination: rawTermination,
          speed: normalizeSpeed(g.time_class),
          timeControl: g.time_control || g.time_class || "-",
          openingName: openingParsed.name,
          eco: ecoHeader,
          pgn: g.pgn,
          moveCount: countMovesFromPgn(g.pgn),
          platformAccuracy:
            g.accuracies
              ? (isWhite ? g.accuracies.white : g.accuracies.black) ?? null
              : null,
        });
      }
    }

    writeCache(cacheKey, collected);
    return { platform: "chesscom", username, games: collected, error: null, cached: false };
  } catch {
    return {
      platform: "chesscom",
      username,
      games: [],
      error: "Não foi possível conectar ao Chess.com pelo navegador. Verifique sua conexão.",
      cached: false,
    };
  }
}

interface LichessGame {
  id: string;
  speed?: string;
  perf?: string;
  createdAt?: number;
  lastMoveAt?: number;
  status?: string;
  winner?: "white" | "black";
  pgn?: string;
  opening?: { eco?: string; name?: string };
  clock?: { initial?: number; increment?: number };
  players?: {
    white?: { user?: { name?: string; id?: string }; rating?: number; analysis?: { accuracy?: number } };
    black?: { user?: { name?: string; id?: string }; rating?: number; analysis?: { accuracy?: number } };
  };
}

/**
 * Busca partidas públicas do Lichess (NDJSON) DIRETO do navegador do usuário.
 */
export async function fetchLichessGames(
  rawUsername: string,
  options: { maxGames?: number; forceRefresh?: boolean } = {}
): Promise<PlatformFetchResult> {
  const username = sanitizeUsername(rawUsername);
  const maxGames = options.maxGames ?? 20;
  if (!username) {
    return { platform: "lichess", username: "", games: [], error: "Informe um nick válido.", cached: false };
  }

  const cacheKey = getCacheKey("lichess", username, maxGames);
  if (!options.forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached) {
      return { platform: "lichess", username, games: cached, error: null, cached: true };
    }
  }

  try {
    const endpoint = `https://lichess.org/api/games/user/${encodeURIComponent(
      username
    )}?max=${maxGames}&pgnInJson=true&opening=true`;
    const res = await fetch(endpoint, {
      headers: {
        Accept: "application/x-ndjson",
      },
    });

    if (res.status === 404) {
      return {
        platform: "lichess",
        username,
        games: [],
        error: `Usuário "${username}" não encontrado no Lichess.`,
        cached: false,
      };
    }
    if (res.status === 429) {
      return {
        platform: "lichess",
        username,
        games: [],
        error: "Limite temporário da API do Lichess. Aguarde um minuto e tente novamente.",
        cached: false,
      };
    }
    if (!res.ok) {
      return {
        platform: "lichess",
        username,
        games: [],
        error: `Lichess retornou erro ${res.status}.`,
        cached: false,
      };
    }

    const ndjson = await res.text();
    const lines = ndjson.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const targetLower = username.toLowerCase();
    const collected: NormalizedExternalGame[] = [];

    for (const line of lines) {
      try {
        const g = JSON.parse(line) as LichessGame;
        if (!g.id || !g.pgn) continue;

        const whiteName = g.players?.white?.user?.name || "Brancas";
        const blackName = g.players?.black?.user?.name || "Pretas";
        const whiteId = g.players?.white?.user?.id?.toLowerCase() || whiteName.toLowerCase();
        const isWhite = whiteId === targetLower || whiteName.toLowerCase() === targetLower;
        const userColor: "w" | "b" = isWhite ? "w" : "b";

        let outcome: GameOutcome = "draw";
        let result = "1/2-1/2";
        if (g.winner === "white") {
          result = "1-0";
          outcome = isWhite ? "win" : "loss";
        } else if (g.winner === "black") {
          result = "0-1";
          outcome = isWhite ? "loss" : "win";
        }

        const timeControl = g.clock
          ? `${Math.round((g.clock.initial ?? 0) / 60)}+${g.clock.increment ?? 0}`
          : g.speed || "-";

        collected.push({
          id: `lichess:${g.id}`,
          source: "lichess",
          externalGameId: g.id,
          url: `https://lichess.org/${g.id}`,
          playedAt: g.createdAt ? new Date(g.createdAt).toISOString() : new Date().toISOString(),
          whitePlayer: whiteName,
          blackPlayer: blackName,
          whiteRating: g.players?.white?.rating ?? null,
          blackRating: g.players?.black?.rating ?? null,
          userColor,
          outcome,
          result,
          termination: g.status ?? null,
          speed: normalizeSpeed(g.speed || g.perf),
          timeControl,
          openingName: g.opening?.name || "Abertura desconhecida",
          eco: g.opening?.eco ?? null,
          pgn: g.pgn,
          moveCount: countMovesFromPgn(g.pgn),
          platformAccuracy:
            (isWhite
              ? g.players?.white?.analysis?.accuracy
              : g.players?.black?.analysis?.accuracy) ?? null,
        });
      } catch {
        // Ignora linha NDJSON malformada
      }
    }

    writeCache(cacheKey, collected);
    return { platform: "lichess", username, games: collected, error: null, cached: false };
  } catch {
    return {
      platform: "lichess",
      username,
      games: [],
      error: "Não foi possível conectar ao Lichess pelo navegador. Verifique sua conexão.",
      cached: false,
    };
  }
}

export async function fetchBothPlatforms(params: {
  lichessUsername?: string | null;
  chesscomUsername?: string | null;
  maxPerPlatform?: number;
  forceRefresh?: boolean;
}): Promise<{
  games: NormalizedExternalGame[];
  results: PlatformFetchResult[];
}> {
  const tasks: Array<Promise<PlatformFetchResult>> = [];
  if (params.lichessUsername?.trim()) {
    tasks.push(
      fetchLichessGames(params.lichessUsername, {
        maxGames: params.maxPerPlatform ?? 20,
        forceRefresh: params.forceRefresh,
      })
    );
  }
  if (params.chesscomUsername?.trim()) {
    tasks.push(
      fetchChessComGames(params.chesscomUsername, {
        maxGames: params.maxPerPlatform ?? 20,
        forceRefresh: params.forceRefresh,
      })
    );
  }

  const results = await Promise.all(tasks);
  const games = results
    .flatMap((r) => r.games)
    .sort((a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime());

  return { games, results };
}
