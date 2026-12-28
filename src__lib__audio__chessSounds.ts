export type SoundPackId = "classic" | "wood" | "arcade";
export type ChessSoundEvent = "move" | "capture" | "check" | "victory" | "defeat";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === "suspended") {
    void sharedCtx.resume();
  }
  return sharedCtx;
}

/**
 * Sintetizador Web Audio leve (zero arquivos MP3, zero banda de servidor).
 */
export function playChessSound(event: ChessSoundEvent, pack: SoundPackId = "classic"): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (pack === "wood") {
    osc.type = "triangle";
  } else if (pack === "arcade") {
    osc.type = "square";
  } else {
    osc.type = "sine";
  }

  const baseVolume = pack === "arcade" ? 0.045 : 0.09;

  if (event === "move") {
    const freq = pack === "wood" ? 210 : pack === "arcade" ? 360 : 280;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.08);
    gain.gain.setValueAtTime(baseVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.start(now);
    osc.stop(now + 0.095);
    return;
  }

  if (event === "capture") {
    const freq = pack === "wood" ? 160 : pack === "arcade" ? 240 : 190;
    osc.frequency.setValueAtTime(freq * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.4, now + 0.12);
    gain.gain.setValueAtTime(baseVolume * 1.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.start(now);
    osc.stop(now + 0.135);
    return;
  }

  if (event === "check") {
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(720, now + 0.06);
    gain.gain.setValueAtTime(baseVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.23);
    return;
  }

  if (event === "victory") {
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554.37, now + 0.09);
    osc.frequency.setValueAtTime(659.25, now + 0.18);
    gain.gain.setValueAtTime(baseVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.start(now);
    osc.stop(now + 0.4);
    return;
  }

  // defeat
  osc.frequency.setValueAtTime(330, now);
  osc.frequency.exponentialRampToValueAtTime(160, now + 0.32);
  gain.gain.setValueAtTime(baseVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
  osc.start(now);
  osc.stop(now + 0.36);
}
