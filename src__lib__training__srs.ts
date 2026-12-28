export interface SrsEntry {
  lineId: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
  lastResult: "again" | "good" | "easy";
  updatedAt: string;
}

/** Algoritmo SM-2 simplificado para repetição espaçada de repertório de aberturas */
export function computeNextSrs(
  prev: SrsEntry | undefined,
  lineId: string,
  rating: "again" | "good" | "easy"
): SrsEntry {
  let ease = prev?.easeFactor ?? 2.5;
  let reps = prev?.repetitions ?? 0;
  let interval = prev?.intervalDays ?? 0;

  if (rating === "again") {
    reps = 0;
    interval = 0; // Revisar agora/hoje
    ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
  } else if (rating === "good") {
    reps = reps + 1;
    interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(interval * ease);
    ease = Number(Math.max(1.3, ease).toFixed(2));
  } else {
    reps = reps + 1;
    interval = reps === 1 ? 4 : Math.round(Math.max(2, interval) * ease * 1.3);
    ease = Number((ease + 0.15).toFixed(2));
  }

  const nextDate = new Date(Date.now() + interval * 86400000).toISOString();
  return {
    lineId,
    easeFactor: ease,
    intervalDays: interval,
    repetitions: reps,
    nextReviewAt: nextDate,
    lastResult: rating,
    updatedAt: new Date().toISOString(),
  };
}

export function isLineDueForReview(entry: SrsEntry | undefined): boolean {
  if (!entry) return true;
  return new Date(entry.nextReviewAt).getTime() <= Date.now();
}
