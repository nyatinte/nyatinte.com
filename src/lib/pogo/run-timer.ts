export const BEST_TIME_STORAGE_KEY = "nyatinte-pogo-best-ms";

export type RunTimerState = {
  readonly elapsedMs: number;
  readonly started: boolean;
  readonly frozen: boolean;
};

export type RunTimerEvent = {
  readonly dtMs: number;
  readonly inputActive: boolean;
  readonly reachedGoal: boolean;
  readonly reset: boolean;
};

export type BestTimeStorage = Pick<Storage, "getItem" | "setItem">;

export function idleRunTimer(): RunTimerState {
  return { elapsedMs: 0, frozen: false, started: false };
}

export function stepRunTimer(
  state: RunTimerState,
  event: RunTimerEvent,
): RunTimerState {
  if (event.reset) {
    return idleRunTimer();
  }
  if (state.frozen) {
    return state;
  }
  if (event.reachedGoal) {
    return { elapsedMs: state.elapsedMs, frozen: true, started: state.started };
  }
  if (!state.started && !event.inputActive) {
    return state;
  }
  return {
    elapsedMs: state.elapsedMs + event.dtMs,
    frozen: false,
    started: true,
  };
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatRunTime(ms: number): string {
  const totalCentiseconds = Math.floor(Math.max(0, ms) / 10);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
}

export function getBestTimeStorage(): BestTimeStorage | null {
  try {
    return window.localStorage;
  } catch {
    // Browser privacy settings can deny Web Storage access.
    return null;
  }
}

export function readBestTimeMs(
  storage: BestTimeStorage | null = getBestTimeStorage(),
): number | null {
  if (!storage) {
    return null;
  }
  let raw: string | null;
  try {
    raw = storage.getItem(BEST_TIME_STORAGE_KEY);
  } catch {
    // Web Storage access can be denied by browser privacy settings, so a failed read falls back to no best time.
    return null;
  }
  if (raw === null || raw === "") {
    return null;
  }
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function writeBestTimeIfBetter(
  ms: number,
  currentBestMs: number | null = null,
  storage: BestTimeStorage | null = getBestTimeStorage(),
): number | null {
  const stored = readBestTimeMs(storage);
  const best =
    stored === null
      ? currentBestMs
      : currentBestMs === null
        ? stored
        : Math.min(stored, currentBestMs);
  if (!Number.isFinite(ms) || ms < 0) {
    return best;
  }
  if (best !== null && ms >= best) {
    return best;
  }
  if (storage) {
    try {
      storage.setItem(BEST_TIME_STORAGE_KEY, String(ms));
    } catch {
      // Web Storage access can be denied by browser privacy settings, so the session best stays in memory.
    }
  }
  return ms;
}
