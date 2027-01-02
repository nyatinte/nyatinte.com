import type { SearchStatus } from "../search/types";

type PenguinMode = "idle" | "think";
type PenguinExpression = "natural" | "concern";
type PendingStatus = {
  commitAt: number;
  status: SearchStatus;
};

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
const PIVOT_Y = 114;
const FACE_X = 62.4;
const FACE_Y = 77;
const HAT_ANCHOR_X = 60;
const HAT_ANCHOR_Y = 47;
const HAT_BASE_ROTATE = -7;
const HAT_SCALE_FOLLOW = 0.25;
const EYE_MIN_SCALE = 0.16;
const EYE_CONCERN_SQUEEZE = 0.32;
const EYE_CONCERN_TILT = 44;
const WINK_THRESHOLD = 0.35;
const CYCLE_DURATION = 6;
const BLINK_PERIOD = 3.6;
const MODE_BLEND_DURATION = 0.3;
const CONCERN_BLEND_DURATION = 0.28;
const CONCERN_GAZE_Y = 2.2;
const WINK_DURATION = 0.5;
const WINK_COOLDOWN = 0.25;
const WINK_BLINK_TAIL = 0.1;
const LOADING_SETTLE_DELAY = 0.15;
const EMPTY_SETTLE_DELAY = 0.25;
const SQUISH_DURATION = 0.56;
const SQUISH_HANDOFF = 0.06;

function modeForStatus(status: SearchStatus): PenguinMode {
  return status === "loading" ? "think" : "idle";
}

function expressionForStatus(status: SearchStatus): PenguinExpression {
  return status === "empty" ? "concern" : "natural";
}

function settleDelayForStatus(status: SearchStatus): number {
  if (status === "loading") {
    return LOADING_SETTLE_DELAY;
  }
  if (status === "empty") {
    return EMPTY_SETTLE_DELAY;
  }
  return 0;
}

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(Math.max(value, min), max);

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

const fmt = (value: number) => Number(value.toFixed(3)).toString();

function smoothstep(value: number, start: number, end: number): number {
  const u = clamp((value - start) / (end - start));
  return 0.5 + 0.5 * Math.sin(Math.PI * (u - 0.5));
}

function bell(t: number, s: number, p: number, r: number, e: number): number {
  if (t <= s || t >= e) {
    return 0;
  }
  if (t < p) {
    return smoothstep(t, s, p);
  }
  if (t <= r) {
    return 1;
  }
  return 1 - smoothstep(t, r, e);
}

function blinkAt(time: number): number {
  return bell(time % BLINK_PERIOD, 1.74, 1.8, 1.82, 1.92);
}

function createBlend(initial: number, duration: number) {
  let from = initial;
  let to = initial;
  let start = -duration;
  const value = (time: number) =>
    from === to
      ? to
      : lerp(from, to, smoothstep(time, start, start + duration));

  return {
    endTime: (time: number) =>
      from !== to && to === 0 ? start + duration : time,
    set(next: number, time: number) {
      if (next === to) {
        return;
      }
      from = value(time);
      to = next;
      start = time;
    },
    target: () => to,
    value,
  };
}

export function formatBodyTransform(pose: PenguinPose): string {
  return `translate(${fmt(PIVOT_X + pose.bodyX)} ${fmt(PIVOT_Y + pose.bodyY)}) rotate(${fmt(pose.bodyRotate)}) scale(${fmt(pose.scaleX)} ${fmt(pose.scaleY)}) translate(${-PIVOT_X} ${-PIVOT_Y})`;
}

export function formatFaceTransform(pose: PenguinPose): string {
  return `translate(${fmt(FACE_X + pose.gazeX)} ${fmt(FACE_Y + pose.gazeY)}) rotate(${fmt(pose.gazeRoll)})`;
}

export function formatEyes(pose: PenguinPose) {
  const tilt = EYE_CONCERN_TILT * pose.concern;
  const openScale = Math.max(
    EYE_MIN_SCALE,
    pose.open * (1 - EYE_CONCERN_SQUEEZE * pose.concern),
  );
  const rightScale =
    pose.wink > 0
      ? Math.max(EYE_MIN_SCALE, 1 - pose.wink / WINK_THRESHOLD)
      : openScale;

  return {
    left: `translate(-9.65 -6.4) rotate(${tilt}) scale(1 ${openScale})`,
    right: `translate(11.45 -7.3) rotate(${-tilt}) scale(1 ${rightScale})`,
    winkArc: pose.wink > WINK_THRESHOLD,
  };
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
  return `translate(${fmt(movedX)} ${fmt(movedY)}) rotate(${fmt(pose.bodyRotate + HAT_BASE_ROTATE)}) scale(${fmt(scaleX)} ${fmt(scaleY)}) translate(${-HAT_ANCHOR_X} ${-HAT_ANCHOR_Y})`;
}

export function createPenguinMotion(
  initialMode: PenguinMode,
  initialExpression: PenguinExpression,
) {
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
  let committedStatus: SearchStatus =
    initialMode === "think"
      ? "loading"
      : initialExpression === "concern"
        ? "empty"
        : "idle";
  let pendingStatus: PendingStatus | null = null;

  function setExpression(next: PenguinExpression, time: number) {
    const target = next === "concern" ? 1 : 0;
    if (target === concernBlend.target()) {
      return;
    }
    if (target === 1 && winkStart !== null && time < winkStart) {
      winkStart = null;
    }
    concernBlend.set(target, time);
  }

  function setMode(next: PenguinMode, time: number) {
    thinkBlend.set(next === "think" ? 1 : 0, time);
  }

  function triggerWink(time: number) {
    if (
      winkStart !== null &&
      time < winkStart + WINK_DURATION + WINK_COOLDOWN
    ) {
      return;
    }
    winkStart = Math.max(time, concernBlend.endTime(time));
  }

  function commitStatus(next: SearchStatus, time: number) {
    const previous = committedStatus;
    committedStatus = next;
    setMode(modeForStatus(next), time);
    setExpression(expressionForStatus(next), time);
    if (next === "ready" && previous !== "ready") {
      triggerWink(time);
    }
  }

  function flushPendingStatus(time: number) {
    if (pendingStatus !== null && time >= pendingStatus.commitAt) {
      const next = pendingStatus;
      pendingStatus = null;
      commitStatus(next.status, next.commitAt);
    }
  }

  function setStatus(next: SearchStatus, time: number) {
    flushPendingStatus(time);
    if (next === committedStatus) {
      pendingStatus = null;
      return;
    }
    if (pendingStatus !== null && pendingStatus.status === next) {
      return;
    }
    const delay = settleDelayForStatus(next);
    if (delay === 0) {
      pendingStatus = null;
      commitStatus(next, time);
      return;
    }
    pendingStatus = { commitAt: time + delay, status: next };
  }

  function squishAt(time: number): number {
    if (squishStart === null) {
      return 0;
    }
    const elapsed = time - squishStart;
    if (elapsed >= SQUISH_DURATION) {
      return 0;
    }
    const p = clamp(elapsed / SQUISH_DURATION);
    const curve =
      0.28 * bell(p, 0, 0.16, 0.22, 0.48) -
      0.12 * bell(p, 0.32, 0.52, 0.54, 0.78) +
      0.045 * bell(p, 0.66, 0.8, 0.82, 1);
    return elapsed < SQUISH_HANDOFF
      ? lerp(squishFrom, curve, smoothstep(elapsed, 0, SQUISH_HANDOFF))
      : curve;
  }

  function sample(time: number): PenguinPose {
    flushPendingStatus(time);
    const think = thinkBlend.value(time);
    const concern = concernBlend.value(time);
    const p = (time % CYCLE_DURATION) / CYCLE_DURATION;
    const breath = Math.sin(2 * Math.PI * p) ** 2;
    const sway =
      bell(p, 0.12, 0.24, 0.38, 0.5) - bell(p, 0.62, 0.74, 0.86, 0.96);
    const blink = blinkAt(time);

    let bodyX = lerp(0.8, 2.2, think) * sway;
    let bodyY = -1.4 * think * breath + 0.6 * concern;
    let bodyRotate = lerp(1.1, 6.2, think) * sway;
    let squash =
      -lerp(0.022, 0.015, think) * breath + squishAt(time) + 0.015 * concern;
    let wink = 0;
    const winkElapsed =
      winkStart !== null && time >= winkStart ? time - winkStart : null;
    const suppressBlink =
      (squishStart !== null && time - squishStart < SQUISH_DURATION * 0.75) ||
      (winkElapsed !== null && winkElapsed < WINK_DURATION + WINK_BLINK_TAIL);

    if (winkElapsed !== null && winkElapsed < WINK_DURATION) {
      const wp = clamp(winkElapsed / WINK_DURATION);
      wink = bell(wp, 0.05, 0.25, 0.45, 0.8);
      const tilt = Math.sin(Math.PI * wp);
      bodyX += tilt;
      bodyY -= 0.9 * tilt;
      bodyRotate += 3.8 * tilt - 0.6 * bell(wp, 0.65, 0.82, 0.82, 1);
      squash += 0.018 * wink;
    }

    const scaleX = 1 + clamp(squash, -0.35, 0.45);
    return {
      bodyRotate,
      bodyX,
      bodyY,
      concern,
      gazeRoll: lerp(0.8, 2.5, think) * sway,
      gazeX: lerp(1.4, 3.6, think) * sway * (1 - 0.5 * concern),
      gazeY: -0.6 * breath - 2.6 * think + CONCERN_GAZE_Y * concern,
      open: 1 - (suppressBlink ? 0 : blink),
      scaleX,
      scaleY: 1 / scaleX,
      wink,
    };
  }

  function syncStatus(next: SearchStatus, time: number) {
    pendingStatus = null;
    committedStatus = next;
    winkStart = null;
    setMode(modeForStatus(next), time);
    setExpression(expressionForStatus(next), time);
  }

  return {
    sample,
    sampleStatic(): PenguinPose {
      const concern = concernBlend.target();
      return {
        bodyRotate: 0,
        bodyX: 0,
        bodyY: 0,
        concern,
        gazeRoll: 0,
        gazeX: 0,
        gazeY: CONCERN_GAZE_Y * concern,
        open: 1,
        scaleX: 1,
        scaleY: 1,
        wink: 0,
      };
    },
    setExpression,
    setMode,
    setStatus,
    syncStatus,
    triggerSquish(time: number) {
      squishFrom = squishAt(time);
      squishStart = time;
    },
    triggerWink,
  };
}
