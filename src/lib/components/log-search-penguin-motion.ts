export type PenguinMode = "idle" | "think";
export type PenguinExpression = "natural" | "concern";

export type PenguinPose = {
  bodyRotate: number;
  bodyX: number;
  bodyY: number;
  concern: number;
  gazeRoll: number;
  gazeX: number;
  gazeY: number;
  open: number;
  scaleX: number;
  scaleY: number;
  wink: number;
};

const PIVOT_X = 60;
const PIVOT_Y = 112;
const FACE_X = 57.4;
const FACE_Y = 78.5;
const FACE_REST_ROTATE = 6;
const HAT_ANCHOR_X = 60.5;
const HAT_ANCHOR_Y = 47.4;
const HAT_SCALE_FOLLOW = 0.25;

const CYCLE_DURATION = 6;
const BLINK_DURATION = 3.6;
const BLINK_PEAK = 1.8;
const BLINK_WIDTH = 0.18;
const MODE_BLEND_DURATION = 0.3;
const CONCERN_BLEND_DURATION = 0.28;
const WINK_DURATION = 0.5;
const WINK_BLINK_TAIL = 0.12;
const SQUISH_DURATION = 0.56;
const SQUISH_HANDOFF_DURATION = 0.06;

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(Math.max(value, min), max);
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

function smoothstep(value: number, start: number, end: number): number {
  const u = clamp((value - start) / (end - start));
  return u * u * u * (10 + u * (6 * u - 15));
}

function bell(t: number, s: number, p: number, r: number, e: number): number {
  return smoothstep(t, s, p) * (1 - smoothstep(t, r, e));
}

function osc(progress: number, cycles: number): number {
  return (1 - Math.cos(Math.PI * 2 * cycles * progress)) / 2;
}

function wrap(elapsed: number, duration: number): number {
  return (((elapsed % duration) + duration) % duration) / duration;
}

function fmt(value: number): string {
  return Number(value.toFixed(3)).toString();
}

function createBlend(initial: number, duration: number) {
  let from = initial;
  let to = initial;
  let start = -duration;

  function value(time: number): number {
    if (from === to) {
      return to;
    }
    return lerp(from, to, smoothstep(time, start, start + duration));
  }

  return {
    endTime(time: number): number {
      return from !== to && to === 0 ? start + duration : time;
    },
    set(next: number, time: number) {
      if (next === to) {
        return;
      }
      from = value(time);
      to = next;
      start = time;
    },
    value,
  };
}

function squishCurve(progress: number): number {
  return (
    0.28 * bell(progress, 0, 0.16, 0.22, 0.48) -
    0.12 * bell(progress, 0.32, 0.52, 0.54, 0.78) +
    0.045 * bell(progress, 0.66, 0.8, 0.82, 1)
  );
}

export function formatBodyTransform(pose: PenguinPose): string {
  return `translate(${fmt(PIVOT_X + pose.bodyX)} ${fmt(PIVOT_Y + pose.bodyY)}) rotate(${fmt(pose.bodyRotate)}) scale(${fmt(pose.scaleX)} ${fmt(pose.scaleY)}) translate(${-PIVOT_X} ${-PIVOT_Y})`;
}

export function formatFaceTransform(pose: PenguinPose): string {
  return `translate(${fmt(FACE_X + pose.gazeX)} ${fmt(FACE_Y + pose.gazeY)}) rotate(${fmt(FACE_REST_ROTATE + pose.gazeRoll)})`;
}

export function formatHatTransform(pose: PenguinPose): string {
  const rad = (pose.bodyRotate * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = (HAT_ANCHOR_X - PIVOT_X) * pose.scaleX;
  const dy = (HAT_ANCHOR_Y - PIVOT_Y) * pose.scaleY;
  const movedX = PIVOT_X + pose.bodyX + dx * cos - dy * sin;
  const movedY = PIVOT_Y + pose.bodyY + dx * sin + dy * cos;
  const scaleX = 1 + (pose.scaleX - 1) * HAT_SCALE_FOLLOW;
  const scaleY = 1 + (pose.scaleY - 1) * HAT_SCALE_FOLLOW;
  return `translate(${fmt(movedX)} ${fmt(movedY)}) rotate(${fmt(pose.bodyRotate)}) scale(${fmt(scaleX)} ${fmt(scaleY)}) translate(${-HAT_ANCHOR_X} ${-HAT_ANCHOR_Y})`;
}

export function sampleStaticPose(expression: PenguinExpression): PenguinPose {
  return {
    bodyRotate: 0,
    bodyX: 0,
    bodyY: 0,
    concern: expression === "concern" ? 1 : 0,
    gazeRoll: 0,
    gazeX: 0,
    gazeY: expression === "concern" ? 2.2 : 0,
    open: 1,
    scaleX: 1,
    scaleY: 1,
    wink: 0,
  };
}

export function createPenguinMotion(
  initialMode: PenguinMode,
  initialExpression: PenguinExpression,
) {
  let expression = initialExpression;
  const thinkBlend = createBlend(
    initialMode === "think" ? 1 : 0,
    MODE_BLEND_DURATION,
  );
  const concernBlend = createBlend(
    initialExpression === "concern" ? 1 : 0,
    CONCERN_BLEND_DURATION,
  );
  let winkStart: number | null = null;
  let squishStart: number | null = null;
  let squishFrom = 0;

  function squishAt(time: number) {
    if (squishStart === null) {
      return { amount: 0, active: false };
    }
    const elapsed = time - squishStart;
    if (elapsed >= SQUISH_DURATION) {
      return { amount: 0, active: false };
    }
    const progress = clamp(elapsed / SQUISH_DURATION);
    const blend =
      elapsed < SQUISH_HANDOFF_DURATION
        ? smoothstep(elapsed, 0, SQUISH_HANDOFF_DURATION)
        : 1;
    return {
      active: progress < 0.75,
      amount: lerp(squishFrom, squishCurve(progress), blend),
    };
  }

  function sample(time: number): PenguinPose {
    const think = thinkBlend.value(time);
    const concern = concernBlend.value(time);
    const squish = squishAt(time);
    const p = wrap(time, CYCLE_DURATION);
    const breath = osc(p, 2);
    const sway =
      bell(p, 0.12, 0.24, 0.38, 0.5) - bell(p, 0.62, 0.74, 0.86, 0.96);
    const blinkTime = wrap(time, BLINK_DURATION) * BLINK_DURATION;
    const blink = bell(
      blinkTime,
      BLINK_PEAK - 0.36 * BLINK_WIDTH,
      BLINK_PEAK,
      BLINK_PEAK + 0.09 * BLINK_WIDTH,
      BLINK_PEAK + 0.64 * BLINK_WIDTH,
    );

    let bodyX = lerp(0.8, 2.2, think) * sway;
    let bodyY = -1.4 * think * breath + 0.6 * concern;
    let bodyRotate = lerp(1.1, 6.2, think) * sway;
    const gazeX = lerp(1.4, 3.6, think) * sway * (1 - 0.5 * concern);
    const gazeY = -0.6 * breath - 2.6 * think + 2.2 * concern;
    let squash =
      -lerp(0.022, 0.015, think) * breath + squish.amount + 0.015 * concern;
    let wink = 0;
    let suppressBlink = squish.active;

    if (winkStart !== null && time >= winkStart) {
      const elapsed = time - winkStart;
      if (elapsed < WINK_DURATION + WINK_BLINK_TAIL) {
        suppressBlink = true;
      }
      if (elapsed < WINK_DURATION) {
        const wp = clamp(elapsed / WINK_DURATION);
        wink = bell(wp, 0.06, 0.26, 0.46, 0.78);
        const tilt = bell(wp, 0.02, 0.34, 0.48, 0.96);
        bodyX += tilt;
        bodyY -= 0.9 * tilt;
        bodyRotate += 3.8 * tilt - 0.6 * bell(wp, 0.7, 0.84, 0.84, 1);
        squash += 0.018 * wink;
      }
    }

    const scaleX = 1 + clamp(squash, -0.35, 0.45);
    return {
      bodyRotate,
      bodyX,
      bodyY,
      concern,
      gazeRoll: lerp(0.8, 2.5, think) * sway,
      gazeX,
      gazeY,
      open: 1 - (suppressBlink ? 0 : blink),
      scaleX,
      scaleY: 1 / scaleX,
      wink,
    };
  }

  return {
    sample,
    sampleStatic: () => sampleStaticPose(expression),
    setExpression(next: PenguinExpression, time: number) {
      if (next === expression) {
        return;
      }
      if (next === "concern" && winkStart !== null && time < winkStart) {
        winkStart = null;
      }
      concernBlend.set(next === "concern" ? 1 : 0, time);
      expression = next;
    },
    setMode(next: PenguinMode, time: number) {
      thinkBlend.set(next === "think" ? 1 : 0, time);
    },
    triggerSquish(time: number) {
      squishFrom = squishAt(time).amount;
      squishStart = time;
    },
    triggerWink(time: number) {
      winkStart = Math.max(time, concernBlend.endTime(time));
    },
  };
}
