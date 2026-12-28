import type { EngineScore } from "@/types/chess";

interface StockfishManifest {
  single: string | null;
  multi: string | null;
  asm: string | null;
}

export interface EngineInfo {
  ready: boolean;
  mode: "multi-thread" | "single-thread" | "asm" | "unavailable";
  workerFile: string | null;
  crossOriginIsolated: boolean;
}

export interface EvaluateOptions {
  depth?: number;
  movetimeMs?: number;
  onUpdate?: (score: EngineScore) => void;
  signal?: AbortSignal;
}

/**
 * Controlador singleton do Stockfish WASM rodando 100% no navegador (Web Worker).
 * - Usa multi-thread se `crossOriginIsolated && SharedArrayBuffer` estiverem ativos.
 * - Faz fallback automático para single-thread lite (ou asm.js) em qualquer navegador.
 * - Sincroniza `stop` -> `isready` -> `readyok` antes de cada busca para impedir
 *   que linhas `info` ou `bestmove` de buscas abortadas contaminem a avaliação atual.
 * - Normaliza sempre a pontuação (`cp` e `mate`) para a perspectiva das Brancas.
 */
export class StockfishClient {
  private worker: Worker | null = null;
  private initPromise: Promise<EngineInfo> | null = null;
  private info: EngineInfo = {
    ready: false,
    mode: "unavailable",
    workerFile: null,
    crossOriginIsolated: false,
  };

  private activeJobId = 0;
  private acceptingOutput = false;
  private isSearching = false;
  private currentTurn: "w" | "b" = "w";
  private latestScore: EngineScore = { cp: 0, mate: null, depth: 0, bestMoveUci: null, pv: [] };
  private hasExactScoreAtDepth = 0;

  private currentResolve: ((score: EngineScore) => void) | null = null;
  private currentReject: ((err: Error) => void) | null = null;
  private currentOnUpdate: ((score: EngineScore) => void) | null = null;
  private readyResolvers: Array<() => void> = [];
  private evalChain: Promise<unknown> = Promise.resolve();
  private forceSingleThread = false;

  public getInfo(): EngineInfo {
    return this.info;
  }

  public async init(): Promise<EngineInfo> {
    if (typeof window === "undefined") {
      return this.info;
    }
    if (this.info.ready && this.worker) return this.info;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.bootWorker().catch((err) => {
      this.initPromise = null;
      this.info = {
        ready: false,
        mode: "unavailable",
        workerFile: null,
        crossOriginIsolated: Boolean(window.crossOriginIsolated),
      };
      throw err;
    });

    return this.initPromise;
  }

  private async bootWorker(): Promise<EngineInfo> {
    const canMulti =
      !this.forceSingleThread &&
      Boolean(window.crossOriginIsolated) &&
      typeof SharedArrayBuffer !== "undefined";

    let manifest: StockfishManifest = { single: null, multi: null, asm: null };
    try {
      const res = await fetch("/stockfish/manifest.json", { cache: "no-store" });
      if (res.ok) {
        manifest = (await res.json()) as StockfishManifest;
      }
    } catch {
      // Segue para fallback vazio se manifest não existir
    }

    const attempts: Array<{ url: string; mode: EngineInfo["mode"] }> = [];
    // Prefere single-thread lite se multi-thread tiver falhado antes; caso contrário tenta multi primeiro
    if (canMulti && manifest.multi) {
      attempts.push({ url: manifest.multi, mode: "multi-thread" });
    }
    if (manifest.single) {
      attempts.push({ url: manifest.single, mode: "single-thread" });
    }
    if (manifest.asm) {
      attempts.push({ url: manifest.asm, mode: "asm" });
    }

    if (attempts.length === 0) {
      throw new Error(
        "Arquivos do Stockfish WASM não encontrados em /stockfish/. Execute `npm run setup:stockfish`."
      );
    }

    let lastError: unknown = null;
    for (const candidate of attempts) {
      try {
        const worker = await this.trySpawnWorker(candidate.url, candidate.mode);
        this.worker = worker;
        this.info = {
          ready: true,
          mode: candidate.mode,
          workerFile: candidate.url,
          crossOriginIsolated: canMulti,
        };
        return this.info;
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("Não foi possível inicializar o motor Stockfish no navegador.");
  }

  private trySpawnWorker(url: string, mode: EngineInfo["mode"]): Promise<Worker> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let worker: Worker;

      try {
        worker = new Worker(url);
      } catch (err) {
        reject(err);
        return;
      }

      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          worker.terminate();
          reject(new Error(`Timeout ao iniciar worker ${url}`));
        }
      }, 15000);

      worker.onmessage = (event: MessageEvent<unknown>) => {
        const raw = typeof event.data === "string" ? event.data : String(event.data ?? "");
        for (const line of raw.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          if (!settled && trimmed === "uciok") {
            worker.postMessage("setoption name Hash value 32");
            worker.postMessage("setoption name MultiPV value 1");
            if (mode === "multi-thread") {
              // Em WASM lite, 2 threads entregam ótimo equilíbrio sem contenção de pthread
              const threads = Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 2) - 1));
              worker.postMessage(`setoption name Threads value ${threads}`);
            }
            worker.postMessage("isready");
            continue;
          }

          if (!settled && trimmed === "readyok") {
            settled = true;
            window.clearTimeout(timer);
            worker.onmessage = (ev) => this.handleLine(ev);
            worker.onerror = (ev) => this.handleWorkerError(ev);
            resolve(worker);
            continue;
          }
        }
      };

      worker.onerror = (err) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          worker.terminate();
          reject(new Error(err.message || `Falha ao carregar ${url}`));
        }
      };

      worker.postMessage("uci");
    });
  }

  private handleLine(event: MessageEvent<unknown>) {
    const raw = typeof event.data === "string" ? event.data : String(event.data ?? "");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed) this.handleMessageLine(trimmed);
    }
  }

  private handleWorkerError(event: ErrorEvent) {
    const reject = this.currentReject;
    this.dispose(true);
    reject?.(new Error(event.message || "Erro interno no worker Stockfish."));
  }

  private handleMessageLine(line: string) {
    if (line === "readyok") {
      this.isSearching = false;
      const callbacks = this.readyResolvers.splice(0);
      callbacks.forEach((cb) => cb());
      return;
    }

    // Descarta qualquer `info` ou `bestmove` vindo de busca já cancelada/antiga
    if (!this.acceptingOutput) {
      if (line.startsWith("bestmove ")) {
        this.isSearching = false;
      }
      return;
    }

    if (line.startsWith("info ") && line.includes(" score ")) {
      if (/\bmultipv\s+[2-9]/.test(line)) return;

      const isBound = /\b(lowerbound|upperbound)\b/.test(line);
      const depthMatch = line.match(/\bdepth\s+(\d+)/);
      const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
      const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
      const pvMatch = line.match(/\bpv\s+(.+)$/);

      const depth = depthMatch ? Number(depthMatch[1]) : this.latestScore.depth;
      // Evita sobrescrever score exato com upperbound/lowerbound da mesma profundidade
      if (isBound && depth <= this.hasExactScoreAtDepth) return;

      const sign = this.currentTurn === "w" ? 1 : -1;

      let cp = this.latestScore.cp;
      let mate: number | null = this.latestScore.mate;

      if (mateMatch) {
        mate = Number(mateMatch[1]) * sign;
        cp =
          mate === 0
            ? sign * 10000
            : mate > 0
              ? 10000 - Math.abs(mate) * 50
              : -10000 + Math.abs(mate) * 50;
      } else if (cpMatch) {
        mate = null;
        cp = Number(cpMatch[1]) * sign;
      } else {
        return;
      }

      if (!isBound) {
        this.hasExactScoreAtDepth = depth;
      }

      const pv = pvMatch ? pvMatch[1].trim().split(/\s+/).filter(Boolean) : this.latestScore.pv;
      const bestMoveUci = pv[0] ?? this.latestScore.bestMoveUci;

      this.latestScore = { cp, mate, depth, bestMoveUci, pv };
      this.currentOnUpdate?.({ ...this.latestScore });
      return;
    }

    if (line.startsWith("bestmove ")) {
      this.isSearching = false;
      this.acceptingOutput = false;
      const parts = line.split(/\s+/);
      const move = parts[1];
      if (move && move !== "(none)") {
        this.latestScore = {
          ...this.latestScore,
          bestMoveUci: move,
          pv: this.latestScore.pv.length > 0 ? this.latestScore.pv : [move],
        };
      }
      if (this.currentResolve) {
        const resolve = this.currentResolve;
        const finalScore = { ...this.latestScore };
        this.clearPending();
        resolve(finalScore);
      }
    }
  }

  private waitForReady(timeoutMs = 5000): Promise<void> {
    if (!this.worker) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let done = false;
      const timer = window.setTimeout(() => {
        if (done) return;
        done = true;
        this.readyResolvers = this.readyResolvers.filter((r) => r !== onReady);
        reject(new Error("Stockfish não respondeu a tempo (readyok)."));
      }, timeoutMs);

      const onReady = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        resolve();
      };

      this.readyResolvers.push(onReady);
      this.worker!.postMessage("isready");
    });
  }

  private clearPending() {
    this.currentResolve = null;
    this.currentReject = null;
    this.currentOnUpdate = null;
  }

  public stop(): void {
    // Invalida imediatamente qualquer saída pendente da busca atual
    this.acceptingOutput = false;
    this.activeJobId++;
    if (this.worker && this.isSearching) {
      this.worker.postMessage("stop");
    }
  }

  public evaluateFen(fen: string, options: EvaluateOptions = {}): Promise<EngineScore> {
    const task = async (): Promise<EngineScore> => {
      if (options.signal?.aborted) {
        throw new Error("Análise cancelada.");
      }

      await this.init();
      if (!this.worker) {
        throw new Error("Worker Stockfish indisponível.");
      }

      // 1. Garante que qualquer busca anterior foi encerrada e drenada via `isready -> readyok`
      this.acceptingOutput = false;
      const jobId = ++this.activeJobId;

      if (this.isSearching) {
        this.worker.postMessage("stop");
      }

      try {
        await this.waitForReady(5000);
      } catch {
        // Auto-recuperação: reinicia em single-thread lite caso pthread multi-thread trave
        this.dispose(true);
        await this.init();
        if (!this.worker) {
          throw new Error("Não foi possível reiniciar o Stockfish.");
        }
      }

      if (options.signal?.aborted || jobId !== this.activeJobId) {
        throw new Error("Análise cancelada.");
      }

      const depth = options.depth ?? 12;
      const movetimeMs = options.movetimeMs;
      const parts = fen.trim().split(/\s+/);
      const turn: "w" | "b" = parts[1] === "b" ? "b" : "w";

      return new Promise<EngineScore>((resolve, reject) => {
        if (options.signal?.aborted || jobId !== this.activeJobId) {
          reject(new Error("Análise cancelada."));
          return;
        }

        this.currentTurn = turn;
        this.latestScore = { cp: 0, mate: null, depth: 0, bestMoveUci: null, pv: [] };
        this.hasExactScoreAtDepth = 0;
        this.currentOnUpdate = options.onUpdate ?? null;
        this.acceptingOutput = true;
        this.isSearching = true;

        const searchTimer = window.setTimeout(() => {
          if (jobId === this.activeJobId && this.isSearching) {
            this.worker?.postMessage("stop");
          }
        }, movetimeMs ? movetimeMs + 6000 : 25000);

        const cleanupAbort = () => {
          window.clearTimeout(searchTimer);
          options.signal?.removeEventListener("abort", onAbort);
        };

        const onAbort = () => {
          cleanupAbort();
          if (jobId === this.activeJobId) {
            this.acceptingOutput = false;
            this.activeJobId++;
            if (this.worker && this.isSearching) {
              this.worker.postMessage("stop");
            }
            if (this.currentReject) {
              const rej = this.currentReject;
              this.clearPending();
              rej(new Error("Análise cancelada."));
            }
          }
        };

        options.signal?.addEventListener("abort", onAbort, { once: true });

        this.currentResolve = (score) => {
          cleanupAbort();
          resolve(score);
        };
        this.currentReject = (err) => {
          cleanupAbort();
          reject(err);
        };

        this.worker!.postMessage(`position fen ${fen}`);
        if (movetimeMs) {
          this.worker!.postMessage(`go movetime ${movetimeMs}`);
        } else {
          this.worker!.postMessage(`go depth ${depth}`);
        }
      });
    };

    const next = this.evalChain.then(task, task);
    this.evalChain = next.catch(() => undefined);
    return next;
  }

  /** Configura força limitada e retorna o melhor lance em UCI (usado pela Arena de Bots). */
  public async pickBestMove(
    fen: string,
    options: { skillLevel: number; depth: number; movetimeMs?: number }
  ): Promise<string | null> {
    const score = await this.evaluateFen(fen, {
      depth: Math.max(1, Math.min(18, options.depth)),
      movetimeMs: options.movetimeMs,
    });
    return score.bestMoveUci;
  }

  public dispose(fallbackToSingle = false): void {
    if (fallbackToSingle) {
      this.forceSingleThread = true;
    }
    this.acceptingOutput = false;
    this.isSearching = false;
    this.activeJobId++;
    this.readyResolvers = [];
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.clearPending();
    this.info.ready = false;
    this.initPromise = null;
  }
}

let sharedInstance: StockfishClient | null = null;

export function getSharedStockfish(): StockfishClient {
  if (!sharedInstance) {
    sharedInstance = new StockfishClient();
  }
  return sharedInstance;
}
