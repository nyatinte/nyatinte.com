export type PenguinMode = "idle" | "think";
export type PenguinExpression = "natural" | "concern";

type EyeState = {
  concern: number;
  open: number;
  wink: number;
};

type EyePathSpec = {
  d: string;
  strokeWidth: number;
};

export type PenguinPose = {
  bodyRotate: number;
  bodyX: number;
  bodyY: number;
  gazeRoll: number;
  gazeX: number;
  gazeY: number;
  leftEye: EyeState;
  rightEye: EyeState;
  scaleX: number;
  scaleY: number;
};

type ModePose = {
  blink: number;
  bodyRotate: number;
  bodyX: number;
  bodyY: number;
  gazeRoll: number;
  gazeX: number;
  gazeY: number;
  squash: number;
};

type BlinkEvent = { duration: number; peak: number };
type SquishSample = { amount: number; progress: number | null };

const PIVOT_X = 60;
const PIVOT_Y = 112;
const FACE_X = 57.4;
const FACE_Y = 78.5;
const FACE_REST_ROTATE = 6;

const IDLE_DURATION = 7.2;
const THINK_DURATION = 5.2;
const MODE_BLEND_DURATION = 0.3;
const CONCERN_BLEND_DURATION = 0.28;
const WINK_DURATION = 0.5;
const WINK_BLINK_TAIL = 0.12;
const SQUISH_DURATION = 0.56;
const SQUISH_HANDOFF_DURATION = 0.06;

const IDLE_BLINKS: ReadonlyArray<BlinkEvent> = [
  { duration: 0.17, peak: 1.9 },
  { duration: 0.2, peak: 5.6 },
];

const THINK_BLINKS: ReadonlyArray<BlinkEvent> = [
  { duration: 0.17, peak: 1.6 },
  { duration: 0.16, peak: 4.1 },
];

const BLINK_CLOSE_SHARE = 0.36;
const BLINK_HOLD_SHARE = 0.09;
const BLINK_OPEN_SHARE = 1 - BLINK_CLOSE_SHARE;

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(Math.max(value, min), max);
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

function smoothstep(value: number, start: number, end: number): number {
  if (end <= start) {
    return value >= end ? 1 : 0;
  }
  const u = clamp((value - start) / (end - start));
  return u * u * u * (10 + u * (6 * u - 15));
}

function bell(t: number, s: number, p: number, r: number, e: number): number {
  return smoothstep(t, s, p) * (1 - smoothstep(t, r, e));
}

function osc(progress: number, cycles: number, phase = 0): number {
  return (1 - Math.cos(Math.PI * 2 * (cycles * progress + phase))) / 2;
}

function fmt(value: number): string {
  return Number(value.toFixed(3)).toString();
}

function wrapProgress(elapsed: number, duration: number): number {
  return (((elapsed % duration) + duration) % duration) / duration;
}

function blinkAmount(
  elapsed: number,
  duration: number,
  events: ReadonlyArray<BlinkEvent>,
): number {
  const clock = wrapProgress(elapsed, duration) * duration;
  let total = 0;
  for (const event of events) {
    const start = event.peak - BLINK_CLOSE_SHARE * event.duration;
    const holdEnd = event.peak + BLINK_HOLD_SHARE * event.duration;
    const end = event.peak + BLINK_OPEN_SHARE * event.duration;
    total += bell(clock, start, event.peak, holdEnd, end);
  }
  return clamp(total);
}

function sampleMode(mode: PenguinMode, elapsed: number): ModePose {
  if (mode === "think") {
    const p = wrapProgress(elapsed, THINK_DURATION);
    const eyeSweep = bell(p, 0.3, 0.4, 0.68, 0.8);
    const headSweep = bell(p, 0.33, 0.47, 0.7, 0.88);
    const nodDip = bell(p, 0.48, 0.6, 0.68, 0.76);
    const breath = osc(p, 2, 0.05);
    return {
      blink: blinkAmount(elapsed, THINK_DURATION, THINK_BLINKS),
      bodyRotate: -6 + 12.5 * headSweep,
      bodyX: -2.2 + 4.4 * headSweep,
      bodyY: -1.4 * breath,
      gazeRoll: -2.5 + 5 * eyeSweep,
      gazeX: -3.8 + 7.6 * eyeSweep,
      gazeY: -3.6 - 0.5 * breath + nodDip,
      squash: -0.015 * breath,
    };
  }
  const p = wrapProgress(elapsed, IDLE_DURATION);
  const breath = 0.6 * osc(p, 2) + 0.4 * osc(p, 3);
  const sway = bell(p, 0.12, 0.22, 0.34, 0.45) - bell(p, 0.62, 0.7, 0.82, 0.94);
  return {
    blink: blinkAmount(elapsed, IDLE_DURATION, IDLE_BLINKS),
    bodyRotate: 1.1 * sway,
    bodyX: 0.8 * sway,
    bodyY: 0,
    gazeRoll: 0.8 * sway,
    gazeX: 1.4 * sway,
    gazeY: -0.6 * breath,
    squash: -0.022 * breath,
  };
}

function blendModePose(from: ModePose, to: ModePose, t: number): ModePose {
  return {
    blink: lerp(from.blink, to.blink, t),
    bodyRotate: lerp(from.bodyRotate, to.bodyRotate, t),
    bodyX: lerp(from.bodyX, to.bodyX, t),
    bodyY: lerp(from.bodyY, to.bodyY, t),
    gazeRoll: lerp(from.gazeRoll, to.gazeRoll, t),
    gazeX: lerp(from.gazeX, to.gazeX, t),
    gazeY: lerp(from.gazeY, to.gazeY, t),
    squash: lerp(from.squash, to.squash, t),
  };
}

function squishCurve(progress: number): number {
  const press = bell(progress, 0, 0.16, 0.22, 0.48);
  const rebound = bell(progress, 0.32, 0.52, 0.54, 0.78);
  const settle = bell(progress, 0.66, 0.8, 0.82, 1);
  return 0.28 * press - 0.12 * rebound + 0.045 * settle;
}

const EYE_HALF = 4.1;
const EYE_STROKE = 5.2;
const EYE_REST_STROKE = 3.0;
const EYE_CLOSED_HALF = 4.2;
const EYE_CLOSED_STROKE = 2.4;
const EYE_TILT_RAD = (14 * Math.PI) / 180;
const EYE_TILT_X = Math.sin(EYE_TILT_RAD);
const EYE_TILT_Y = Math.cos(EYE_TILT_RAD);

export function buildEyePath(eye: EyeState, side: -1 | 1): EyePathSpec {
  const open = clamp(eye.open);
  const wink = clamp(eye.wink);
  const concern = clamp(eye.concern);
  if (wink > 0.001) {
    if (wink < 0.35) {
      const u = 1 - wink / 0.35;
      const half = EYE_HALF * u;
      const yMid = lerp(0.35, 0, u);
      return {
        d: `M ${fmt(half * EYE_TILT_X)} ${fmt(yMid - half * EYE_TILT_Y)} Q 0 ${fmt(yMid)} ${fmt(-half * EYE_TILT_X)} ${fmt(yMid + half * EYE_TILT_Y)}`,
        strokeWidth: lerp(EYE_STROKE * 0.49, EYE_STROKE, u),
      };
    }
    const t = (wink - 0.35) / 0.65;
    const x = EYE_CLOSED_HALF * t;
    const yEnd = lerp(0.35, 1.5, t);
    return {
      d: `M ${fmt(-x)} ${fmt(yEnd)} Q 0 ${fmt(lerp(0.35, -3.9, t))} ${fmt(x)} ${fmt(yEnd)}`,
      strokeWidth: lerp(EYE_STROKE * 0.49, EYE_CLOSED_STROKE, t),
    };
  }
  if (concern > 0.001) {
    const concernBlend = smoothstep(concern, 0, 1);
    const blinkScale = open > 0.2 ? (open - 0.2) / 0.8 : 0;
    const yScale = 0.35 + 0.65 * open;
    const openHalf = EYE_HALF * blinkScale;
    const x0 = lerp(
      openHalf * EYE_TILT_X,
      side === -1 ? 3.2 : -3.2,
      concernBlend,
    );
    const y0 = lerp(-openHalf * EYE_TILT_Y, -1.7 * yScale, concernBlend);
    const x1 = lerp(
      -openHalf * EYE_TILT_X,
      side === -1 ? -3.8 : 3.8,
      concernBlend,
    );
    const y1 = lerp(openHalf * EYE_TILT_Y, 2.1 * yScale, concernBlend);
    return {
      d: `M ${fmt(x0)} ${fmt(y0)} Q 0 ${fmt(lerp(0, 0.16 * open, concernBlend))} ${fmt(x1)} ${fmt(y1)}`,
      strokeWidth: lerp(
        lerp(2.2, EYE_STROKE, blinkScale),
        lerp(2.2, 3.2, open),
        concernBlend,
      ),
    };
  }
  if (open > 0.25) {
    const u = (open - 0.25) / 0.75;
    const half = EYE_HALF * u;
    const yMid = lerp(0.35, 0, u);
    return {
      d: `M ${fmt(half * EYE_TILT_X)} ${fmt(yMid - half * EYE_TILT_Y)} Q 0 ${fmt(yMid)} ${fmt(-half * EYE_TILT_X)} ${fmt(yMid + half * EYE_TILT_Y)}`,
      strokeWidth: lerp(EYE_REST_STROKE, EYE_STROKE, u),
    };
  }
  const v = 1 - open / 0.25;
  const x = EYE_CLOSED_HALF * 0.78 * v;
  return {
    d: `M ${fmt(-x)} 0.35 Q 0 ${fmt(0.35 + 0.75 * v)} ${fmt(x)} 0.35`,
    strokeWidth: lerp(EYE_REST_STROKE, EYE_CLOSED_STROKE, v),
  };
}

export function formatBodyTransform(pose: PenguinPose): string {
  return `translate(${fmt(PIVOT_X + pose.bodyX)} ${fmt(PIVOT_Y + pose.bodyY)}) rotate(${fmt(pose.bodyRotate)}) scale(${fmt(pose.scaleX)} ${fmt(pose.scaleY)}) translate(${-PIVOT_X} ${-PIVOT_Y})`;
}

export function formatFacePatchTransform(pose: PenguinPose): string {
  return `translate(${fmt(FACE_X + pose.gazeX * 0.4)} ${fmt(FACE_Y + pose.gazeY * 0.3)}) rotate(${fmt(FACE_REST_ROTATE + pose.gazeRoll * 0.45)})`;
}

export function formatFeaturesTransform(pose: PenguinPose): string {
  return `translate(${fmt(FACE_X + pose.gazeX)} ${fmt(FACE_Y + pose.gazeY)}) rotate(${fmt(FACE_REST_ROTATE + pose.gazeRoll)})`;
}

export function sampleStaticPose(expression: PenguinExpression): PenguinPose {
  const concern = expression === "concern" ? 1 : 0;
  return {
    bodyRotate: 0,
    bodyX: 0,
    bodyY: 0,
    gazeRoll: 0,
    gazeX: 0,
    gazeY: expression === "concern" ? 2.2 : 0,
    leftEye: { concern, open: 1, wink: 0 },
    rightEye: { concern, open: 1, wink: 0 },
    scaleX: 1,
    scaleY: 1,
  };
}

export function createPenguinMotion(
  initialMode: PenguinMode,
  initialExpression: PenguinExpression,
) {
  let mode = initialMode;
  let modeStart = 0;
  let modeFrom: ModePose | null = null;
  let expression = initialExpression;
  let concernFrom = initialExpression === "concern" ? 1 : 0;
  let concernTo = concernFrom;
  let concernStart = -CONCERN_BLEND_DURATION;
  let winkStart: number | null = null;
  let squishStart: number | null = null;
  let squishFrom = 0;

  function concernAt(time: number): number {
    if (concernFrom === concernTo) {
      return concernTo;
    }
    return lerp(
      concernFrom,
      concernTo,
      smoothstep(time, concernStart, concernStart + CONCERN_BLEND_DURATION),
    );
  }

  function squishAt(time: number): SquishSample {
    if (squishStart === null) {
      return { amount: 0, progress: null };
    }
    const elapsed = time - squishStart;
    if (elapsed >= SQUISH_DURATION) {
      return { amount: 0, progress: null };
    }
    const progress = clamp(elapsed / SQUISH_DURATION);
    const blend =
      elapsed < SQUISH_HANDOFF_DURATION
        ? smoothstep(elapsed, 0, SQUISH_HANDOFF_DURATION)
        : 1;
    return { amount: lerp(squishFrom, squishCurve(progress), blend), progress };
  }

  function modePoseAt(time: number): ModePose {
    const incoming = sampleMode(mode, time - modeStart);
    if (modeFrom === null) {
      return incoming;
    }
    const elapsed = time - modeStart;
    if (elapsed >= MODE_BLEND_DURATION) {
      modeFrom = null;
      return incoming;
    }
    return blendModePose(
      modeFrom,
      incoming,
      smoothstep(elapsed, 0, MODE_BLEND_DURATION),
    );
  }

  function setMode(next: PenguinMode, time: number) {
    if (next === mode) {
      return;
    }
    modeFrom = modePoseAt(time);
    mode = next;
    modeStart = time;
  }

  function setExpression(next: PenguinExpression, time: number) {
    if (next === expression) {
      return;
    }
    if (next === "concern" && winkStart !== null && time < winkStart) {
      winkStart = null;
    }
    concernFrom = concernAt(time);
    concernTo = next === "concern" ? 1 : 0;
    concernStart = time;
    expression = next;
  }

  function sample(time: number): PenguinPose {
    const base = modePoseAt(time);

    const concern = concernAt(time);
    const squish = squishAt(time);
    let winkClosure = 0;
    let bodyX = base.bodyX;
    let bodyY = base.bodyY;
    let bodyRotate = base.bodyRotate;
    let squash = base.squash + squish.amount;
    let suppressBlink = squish.progress !== null && squish.progress < 0.75;

    if (winkStart !== null && time >= winkStart) {
      const winkElapsed = time - winkStart;
      if (winkElapsed < WINK_DURATION + WINK_BLINK_TAIL) {
        suppressBlink = true;
      }
      if (winkElapsed < WINK_DURATION) {
        const p = clamp(winkElapsed / WINK_DURATION);
        winkClosure = bell(p, 0.06, 0.26, 0.46, 0.78);
        const tilt = bell(p, 0.02, 0.34, 0.48, 0.96);
        const rebound = bell(p, 0.7, 0.84, 0.84, 1);
        bodyX += tilt;
        bodyY -= 0.9 * tilt;
        bodyRotate += 3.8 * tilt - 0.6 * rebound;
        squash += 0.018 * winkClosure;
      }
    }

    let gazeX = base.gazeX;
    let gazeY = base.gazeY;
    if (concern > 0) {
      gazeY += 2.2 * concern;
      gazeX *= 1 - 0.5 * concern;
      bodyY += 0.6 * concern;
      squash += 0.015 * concern;
    }

    const open = 1 - (suppressBlink ? 0 : base.blink);
    const scaleX = 1 + clamp(squash, -0.35, 0.45);
    return {
      bodyRotate,
      bodyX,
      bodyY,
      gazeRoll: base.gazeRoll,
      gazeX,
      gazeY,
      leftEye: { concern, open, wink: 0 },
      rightEye: { concern, open, wink: winkClosure },
      scaleX,
      scaleY: 1 / scaleX,
    };
  }

  return {
    sample,
    sampleStatic: () => sampleStaticPose(expression),
    setExpression,
    setMode,
    triggerSquish(time: number) {
      squishFrom = squishAt(time).amount;
      squishStart = time;
    },
    triggerWink(time: number) {
      const concernEnd =
        concernFrom !== concernTo && concernTo === 0
          ? concernStart + CONCERN_BLEND_DURATION
          : time;
      winkStart = Math.max(time, concernEnd);
    },
  };
}
