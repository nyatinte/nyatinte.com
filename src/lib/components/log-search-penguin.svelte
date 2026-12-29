<script module lang="ts">
  import type { SearchStatus } from "../search/types";

  export type AvatarRenderStatus = "ready" | "lost" | "unavailable" | "error";

  export type LogSearchPenguinProps = {
    onRenderStatus?: (status: AvatarRenderStatus) => void;
    size?: number;
    status: SearchStatus;
  };

  const BODY_PATH =
    "M 31.5 46 C 46 39 74 44 90 57 C 98 67 102 77 101.2 86 C 100.2 98 92 108 77 111.2 C 64 113 50 112.4 39 110 C 24 106.5 18.2 95.5 18.8 82.5 C 19.5 68 23.5 54 31.5 46 Z";
  const FACE_PATH =
    "M 0 -13.8 C -4.6 -13.8 -6.6 -23.4 -14.2 -23.4 C -23.2 -23.4 -29.4 -13.5 -30 2 C -30.5 15.8 -19.5 24 0 24 C 19.5 24 30.5 15.8 30 2 C 29.4 -13.5 23.2 -22.8 14.2 -22.8 C 6.6 -22.8 4.6 -13.8 0 -13.8 Z";
  const CROWN_PATH =
    "M 38.8 35.5 C 43 25.5 53.5 20.8 65.5 21.8 C 78.5 22.8 87.8 31.2 90.8 44.5 L 84 47 C 68 38.5 52 35.5 38.8 35.5 Z";
  const CROWN_RIBS_PATH =
    "M 59.5 22.8 C 54.4 25.4 50.2 28.8 47.6 34.5 M 64.2 22.8 C 61.4 26 59.5 29.5 58.2 35 M 70.3 23.6 C 71.2 27.2 71.4 31 70.8 36.8 M 76.1 25.6 C 79.4 29 81.6 33.6 82.6 40.5";
  const BRIM_PATH =
    "M 32 47.7 C 30.5 46 30.8 41.2 32.8 37.2 C 34.4 34 36.8 32.2 40.2 32 C 53 31.4 67 33.2 79.8 37.8 C 85.4 39.8 89.8 42.2 92.6 45.2 C 95 47.8 95.6 52.8 94.2 57 C 93.4 59.4 92 60.2 90.6 59.4 C 82.5 53.6 72 49.4 60.6 47.4 C 49.8 45.5 39.4 45.8 33.6 47.8 C 32.8 48.1 32.3 48 32 47.7 Z";
  const BRIM_RIBS_PATH =
    "M 36.8 35.6 L 34.9 43.8 M 43.1 34.6 L 41.4 43.2 M 49.5 34.5 L 47.9 43.3 M 56 35.1 L 54.4 44 M 62.5 36.1 L 60.8 45.2 M 68.9 37.7 L 67.2 46.9 M 75.2 39.7 L 73.4 49.1 M 81.3 42.3 L 79.4 51.8 M 87.1 45.3 L 85.1 54.9 M 92.2 48.8 L 90.4 57.6";
  const WINK_PATH = "M -4.2 1.2 Q 0 -3.4 4.2 1.2";
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import {
    createPenguinMotion,
    formatBodyTransform,
    formatFaceTransform,
    formatHatTransform,
    type PenguinExpression,
    type PenguinMode,
    type PenguinPose,
  } from "./log-search-penguin-motion";

  const EYE_REST_ROTATE = 14;

  let { onRenderStatus, size = 56, status }: LogSearchPenguinProps = $props();

  const idPrefix = $props.id();
  const eyeId = `${idPrefix}-eye`;
  const cheekId = `${idPrefix}-cheek`;

  const mode = $derived<PenguinMode>(status === "loading" ? "think" : "idle");
  const expression = $derived<PenguinExpression>(
    status === "empty" ? "concern" : "natural",
  );

  let motion = createPenguinMotion("idle", "natural");
  const initialReducedMotion = matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  let reducedMotion = $state(initialReducedMotion);
  let pageVisible = $state(true);
  let inView = $state(true);
  let svgElement = $state<SVGSVGElement>();
  let clock = 0;
  let lastTimestamp: number | null = null;
  let frameId = 0;
  let previousStatus: SearchStatus | null = null;

  let pose = $state<PenguinPose>(
    initialReducedMotion ? motion.sampleStatic() : motion.sample(0),
  );

  const bodyTransform = $derived(formatBodyTransform(pose));
  const faceTransform = $derived(formatFaceTransform(pose));
  const hatTransform = $derived(formatHatTransform(pose));
  const eyeScaleY = $derived(
    Math.max(0.16, pose.open * (1 - 0.32 * pose.concern)),
  );
  const leftEyeTransform = $derived(
    `translate(-13.5 -5.5) rotate(${EYE_REST_ROTATE + 48 * pose.concern}) scale(1 ${eyeScaleY})`,
  );
  const rightCapsuleScaleY = $derived(
    pose.wink > 0 ? Math.max(0.16, 1 - pose.wink / 0.35) : eyeScaleY,
  );
  const rightEyeTransform = $derived(
    `translate(13.5 -5.5) rotate(${EYE_REST_ROTATE - 48 * pose.concern}) scale(1 ${rightCapsuleScaleY})`,
  );

  function stopLoop() {
    if (frameId !== 0) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    }
    lastTimestamp = null;
  }

  function tick(timestamp: number) {
    frameId = 0;
    if (reducedMotion || !pageVisible || !inView) {
      lastTimestamp = null;
      return;
    }
    if (lastTimestamp !== null) {
      clock += Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
    }
    lastTimestamp = timestamp;
    pose = motion.sample(clock);
    frameId = requestAnimationFrame(tick);
  }

  function syncLoop() {
    if (reducedMotion || !pageVisible || !inView) {
      stopLoop();
      if (reducedMotion) {
        pose = motion.sampleStatic();
      }
      return;
    }
    if (frameId === 0) {
      lastTimestamp = null;
      frameId = requestAnimationFrame(tick);
    }
  }

  function onVisibilityChange() {
    pageVisible = !document.hidden;
    syncLoop();
  }

  onMount(() => {
    pageVisible = !document.hidden;
    motion = createPenguinMotion(mode, expression);
    pose = reducedMotion ? motion.sampleStatic() : motion.sample(clock);
    onRenderStatus?.("ready");

    const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
      syncLoop();
    };
    motionQuery.addEventListener("change", onMotionChange);

    let observer: IntersectionObserver | undefined;
    if (svgElement && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          inView = entry.isIntersecting;
          syncLoop();
        }
      });
      observer.observe(svgElement);
    }

    syncLoop();

    return () => {
      stopLoop();
      observer?.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
    };
  });

  $effect(() => {
    motion.setMode(mode, clock);
    motion.setExpression(expression, clock);
    if (reducedMotion) {
      pose = motion.sampleStatic();
    }
  });

  $effect(() => {
    if (status === "ready" && previousStatus !== "ready" && !reducedMotion) {
      motion.triggerWink(clock);
    }
    previousStatus = status;
  });

  export function squish() {
    if (!reducedMotion) {
      motion.triggerSquish(clock);
      syncLoop();
    }
  }
</script>

<svelte:document onvisibilitychange={onVisibilityChange} />

<svg
  bind:this={svgElement}
  class="penguin-svg"
  height={size}
  viewBox="0 0 120 120"
  width={size}
  xmlns="http://www.w3.org/2000/svg"
>
  <defs>
    <rect
      id={eyeId}
      fill="#1b1b1d"
      height="13.2"
      rx="2.6"
      width="5.2"
      x="-2.6"
      y="-6.6"
    />
    <ellipse id={cheekId} fill="#fccbbd" rx="5.2" ry="3" />
  </defs>
  <g transform={bodyTransform}>
    <path d={BODY_PATH} fill="#343537" />
    <g transform={faceTransform}>
      <path d={FACE_PATH} fill="#fefdf8" />
      <use href={`#${cheekId}`} x="-21.2" y="4.2" />
      <use href={`#${cheekId}`} x="21.2" y="4.2" />
      <use href={`#${eyeId}`} transform={leftEyeTransform} />
      {#if pose.wink > 0.35}
        <path
          d={WINK_PATH}
          fill="none"
          stroke="#1b1b1d"
          stroke-linecap="round"
          stroke-width="2.4"
          transform="translate(13.5 -5.5)"
        />
      {:else}
        <use href={`#${eyeId}`} transform={rightEyeTransform} />
      {/if}
    </g>
  </g>
  <g transform={hatTransform}>
    <circle cx="71.6" cy="18.8" fill="#418ed6" r="9.4" />
    <path d={CROWN_PATH} fill="#3278be" />
    <path
      d={CROWN_RIBS_PATH}
      fill="none"
      stroke="#296aae"
      stroke-linecap="round"
      stroke-width="2"
    />
    <path d={BRIM_PATH} fill="#529be0" />
    <path
      d={BRIM_RIBS_PATH}
      fill="none"
      stroke="#3e86ce"
      stroke-linecap="round"
      stroke-width="1.8"
    />
  </g>
</svg>

<style>
  .penguin-svg {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    overflow: visible;
  }
</style>
