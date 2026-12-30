import { beforeAll, describe, expect, it } from "vite-plus/test";
import { FIXED_STEP_MS } from "./constants";
import type { Point2D } from "./coords";
import { loadPhysics } from "./physics-load";
import {
  BEST_TIME_STORAGE_KEY,
  formatRunTime,
  idleRunTimer,
  readBestTimeMs,
  type BestTimeStorage,
  stepRunTimer,
  type RunTimerState,
  writeBestTimeIfBetter,
} from "./run-timer";
import { createPogoSimulation } from "./simulate";
import type { PogoInputState } from "./simulate-types";

const IDLE_INPUT: PogoInputState = { jump: false, left: false, right: false };
const RUN_INPUT: PogoInputState = { jump: false, left: false, right: true };
const PAD_Y = 300;
const SPAWN: Point2D = { x: 200, y: PAD_Y };
const GOAL_ZONE = { maxX: 1000, maxY: 320, minX: 240, minY: 150 };
const STAGE_BOUNDS = { maxX: 1400, maxY: 900, minX: 80, minY: 80 };
const PAD: Array<Point2D> = [
  { x: 0, y: PAD_Y },
  { x: 1400, y: PAD_Y },
];

type MemoryStorage = BestTimeStorage & {
  readonly writes: Array<string>;
};

function memoryStorage(initial: string | null = null): MemoryStorage {
  let value = initial;
  const writes: Array<string> = [];
  return {
    getItem: (key) => (key === BEST_TIME_STORAGE_KEY ? value : null),
    setItem: (key, stored) => {
      if (key === BEST_TIME_STORAGE_KEY) {
        value = stored;
        writes.push(stored);
      }
    },
    writes,
  };
}

function timerTick(
  timer: RunTimerState,
  snapshot: { reachedGoal: boolean },
  inputActive: boolean,
): RunTimerState {
  return stepRunTimer(timer, {
    dtMs: FIXED_STEP_MS,
    inputActive,
    reachedGoal: snapshot.reachedGoal,
    reset: false,
  });
}

beforeAll(async () => {
  await loadPhysics();
});

describe("formatRunTime", () => {
  it("ミリ秒を mm:ss.xx 形式にする", () => {
    expect(formatRunTime(0)).toBe("00:00.00");
    expect(formatRunTime(59_999)).toBe("00:59.99");
    expect(formatRunTime(60_000)).toBe("01:00.00");
    expect(formatRunTime(65_432)).toBe("01:05.43");
  });
});

describe("stepRunTimer", () => {
  it("待機中のティックでは開始しない", () => {
    let timer = idleRunTimer();
    for (let tick = 0; tick < 30; tick += 1) {
      timer = timerTick(timer, { reachedGoal: false }, false);
    }
    expect(timer.elapsedMs).toBe(0);
    expect(timer.started).toBe(false);
    expect(timer.frozen).toBe(false);
  });

  it("最初の入力で開始し入力が止まっても動き続ける", () => {
    const started = timerTick(idleRunTimer(), { reachedGoal: false }, true);
    expect(started.started).toBe(true);
    expect(started.elapsedMs).toBe(FIXED_STEP_MS);

    const continued = timerTick(started, { reachedGoal: false }, false);
    expect(continued.started).toBe(true);
    expect(continued.elapsedMs).toBe(FIXED_STEP_MS * 2);
    expect(continued.frozen).toBe(false);
  });

  it("ゴール到達で停止し以降のティックを無視する", () => {
    const running = timerTick(idleRunTimer(), { reachedGoal: false }, true);
    const frozen = timerTick(running, { reachedGoal: true }, true);
    expect(frozen.frozen).toBe(true);
    expect(frozen.elapsedMs).toBe(running.elapsedMs);

    const after = timerTick(frozen, { reachedGoal: false }, true);
    expect(after.elapsedMs).toBe(frozen.elapsedMs);
    expect(after.frozen).toBe(true);
  });

  it("リセットで待機状態に戻る", () => {
    const running = timerTick(idleRunTimer(), { reachedGoal: false }, true);
    const reset = stepRunTimer(running, {
      dtMs: FIXED_STEP_MS,
      inputActive: true,
      reachedGoal: false,
      reset: true,
    });
    expect(formatRunTime(reset.elapsedMs)).toBe("00:00.00");
    expect(reset.started).toBe(false);
    expect(reset.frozen).toBe(false);
  });
});

describe("ベストタイムの保存", () => {
  it("未保存・空・不正な保存値を無視する", () => {
    for (const stored of [null, "", "abc", "-5", "NaN", "Infinity"]) {
      expect(readBestTimeMs(memoryStorage(stored))).toBeNull();
    }
  });

  it("最初のベストを保存しより短い記録で更新しより長い記録は保つ", () => {
    const storage = memoryStorage();
    expect(writeBestTimeIfBetter(4200, null, storage)).toBe(4200);
    expect(readBestTimeMs(storage)).toBe(4200);

    expect(writeBestTimeIfBetter(3900, 4200, storage)).toBe(3900);
    expect(readBestTimeMs(storage)).toBe(3900);

    expect(writeBestTimeIfBetter(3900, 3900, storage)).toBe(3900);
    expect(writeBestTimeIfBetter(5000, 3900, storage)).toBe(3900);
    expect(storage.writes).toEqual(["4200", "3900"]);
  });

  it("ブラウザストレージが使えなくても例外を投げずメモリ上のベストを保つ", () => {
    const throwingGet: BestTimeStorage = {
      getItem: () => {
        throw new Error("storage denied");
      },
      setItem: () => undefined,
    };
    expect(readBestTimeMs(throwingGet)).toBeNull();

    const writes: Array<string> = [];
    const throwingSet: BestTimeStorage = {
      getItem: () => null,
      setItem: (_key, value) => {
        writes.push(value);
        throw new Error("quota exceeded");
      },
    };
    expect(writeBestTimeIfBetter(1234, null, throwingSet)).toBe(1234);
    expect(writes).toEqual(["1234"]);

    const denied: BestTimeStorage = {
      getItem: () => {
        throw new Error("storage denied");
      },
      setItem: () => {
        throw new Error("storage denied");
      },
    };
    expect(writeBestTimeIfBetter(5000, null, denied)).toBe(5000);
    expect(writeBestTimeIfBetter(6000, 5000, denied)).toBe(5000);
    expect(writeBestTimeIfBetter(4000, 5000, denied)).toBe(4000);

    expect(writeBestTimeIfBetter(5000, null, null)).toBe(5000);
    expect(writeBestTimeIfBetter(6000, 5000, null)).toBe(5000);
    expect(writeBestTimeIfBetter(4000, 5000, null)).toBe(4000);
  });
});

describe("シミュレーションでのタイマー", () => {
  it("自動バウンスを無視し入力で開始しゴールで停止する", async () => {
    const sim = await createPogoSimulation({
      goalZone: GOAL_ZONE,
      spawn: SPAWN,
      stageBounds: STAGE_BOUNDS,
      terrain: [{ closed: false, points: PAD }],
    });
    try {
      let timer = idleRunTimer();

      for (let tick = 0; tick < 240; tick += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, IDLE_INPUT);
        timer = timerTick(timer, snapshot, false);
      }
      expect(timer.started).toBe(false);
      expect(formatRunTime(timer.elapsedMs)).toBe("00:00.00");

      let reached = false;
      for (let step = 0; step < 2400 && !reached; step += 1) {
        const input = step < 4 ? RUN_INPUT : IDLE_INPUT;
        const snapshot = sim.step(FIXED_STEP_MS, input);
        timer = timerTick(timer, snapshot, true);
        reached = snapshot.reachedGoal;
      }

      expect(reached).toBe(true);
      expect(timer.frozen).toBe(true);
      expect(timer.elapsedMs).toBeGreaterThan(0);

      const frozenElapsed = timer.elapsedMs;
      const frozenText = formatRunTime(timer.elapsedMs);
      for (let step = 0; step < 240; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, RUN_INPUT);
        timer = timerTick(timer, snapshot, true);
      }
      expect(timer.elapsedMs).toBe(frozenElapsed);
      expect(formatRunTime(timer.elapsedMs)).toBe(frozenText);
    } finally {
      sim.destroy();
    }
  });
});
