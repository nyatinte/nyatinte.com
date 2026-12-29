<script module lang="ts">
  import type { SearchStatus } from "../search/types";

  export type AvatarRenderStatus = "ready" | "lost" | "unavailable" | "error";

  export type LogSearchPenguinProps = {
    onRenderStatus?: (status: AvatarRenderStatus) => void;
    size?: number;
    status: SearchStatus;
  };

  const BODY_PATH =
    "M 30 41 C 55 43 77 55 85 68 C 92 80 95.5 95 96.2 108 C 96.6 118 96.4 130 96 150 L -45 150 L -45 85 C -25 78 -10 70 0 61.7 C 7 56 14 50 21.5 49 L 30 41 Z";
  const FACE_PATCH_PATH =
    "M 0 -8.4 C -6 -8.4 -9 -18.8 -21 -18.8 C -32 -18.8 -37 -12 -39.5 0 C -41 7 -42 15 -42 26 L -42 72 L 42 72 L 42 26 C 42 15 41 7 39.5 0 C 37 -12 32 -18.8 21 -18.8 C 9 -18.8 6 -8.4 0 -8.4 Z";
  const CROWN_PATH =
    "M 27.5 36 C 29 32 32 29.5 35 27.5 C 39.5 25 44.5 23.6 49 23.2 C 54 22.8 60 23 65.1 23.9 C 70 24.5 78 28.5 82.3 32.2 C 86.5 36 90.5 41 93 47 C 94.6 51 95.5 55 95.6 59 L 95 67 L 88 68 C 70 57 45 46 27.5 36 Z";
  const BRIM_PATH =
    "M 12.4 47.5 C 12.4 44.5 14.2 42.2 15.3 40.5 C 17 37.8 19.5 36 21.1 34 C 24 32.2 27 31.8 29.7 31.8 C 40 31.8 50 34.3 60 37.6 C 73 42.3 85 49.5 92.5 55.6 C 96.5 58.8 99.4 63 99.4 68.2 C 99.4 75.5 96.5 82 93.1 83.8 C 91.8 83 89.2 78.8 87 74.7 C 82 65.8 72 61 60 57.2 C 48 53.4 34 50.1 22 48.7 C 17 48.1 13.5 48.9 12.4 47.5 Z";
  const CROWN_RIBS = [
    "M 55 23 C 49 26 44 29.5 42 34.5",
    "M 65.5 23.7 C 61 27 57 31 54.3 37.5",
    "M 72.3 26.2 C 73.2 30 73.2 34 72.6 37.8 C 72.2 40 71.8 41.5 71.4 43",
    "M 79.8 30.2 C 83.5 33.5 85.2 39 85.3 45 L 85.3 50.5",
  ];
  const BRIM_RIBS = [
    "M 25.5 35 L 19.4 45.6",
    "M 35.3 35.4 L 30.4 46.3",
    "M 46.6 37.4 L 42.1 48.5",
    "M 58.5 40.7 L 54.3 51.9",
    "M 70.2 45.3 L 66 56.7",
    "M 80.8 50.9 L 77 62.6",
    "M 90 57.2 L 86.5 69.3",
    "M 96.6 63.8 L 93.8 76.5",
  ];
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import {
    buildEyePath,
    createPenguinMotion,
    formatBodyTransform,
    formatFacePatchTransform,
    formatFeaturesTransform,
    type PenguinExpression,
    type PenguinMode,
    type PenguinPose,
  } from "./log-search-penguin-motion";

  let { onRenderStatus, size = 56, status }: LogSearchPenguinProps = $props();

  const clipPrefix = $props.id();
  const bodyClipId = `${clipPrefix}-body`;
  const crownClipId = `${clipPrefix}-crown`;
  const brimClipId = `${clipPrefix}-brim`;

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
  const facePatchTransform = $derived(formatFacePatchTransform(pose));
  const featuresTransform = $derived(formatFeaturesTransform(pose));
  const leftEyePath = $derived(buildEyePath(pose.leftEye, -1));
  const rightEyePath = $derived(buildEyePath(pose.rightEye, 1));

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
    const nextMode = mode;
    const nextExpression = expression;
    motion.setMode(nextMode, clock);
    motion.setExpression(nextExpression, clock);
    if (reducedMotion) {
      pose = motion.sampleStatic();
    }
  });

  $effect(() => {
    const current = status;
    const skip = reducedMotion;
    if (current === "ready" && previousStatus !== "ready" && !skip) {
      motion.triggerWink(clock);
    }
    previousStatus = current;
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
    <clipPath id={bodyClipId}>
      <path d={BODY_PATH} />
    </clipPath>
    <clipPath id={crownClipId}>
      <path d={CROWN_PATH} />
    </clipPath>
    <clipPath id={brimClipId}>
      <path d={BRIM_PATH} />
    </clipPath>
  </defs>
  <g transform={bodyTransform}>
    <path d={BODY_PATH} fill="#303132" />
    <g clip-path={`url(#${bodyClipId})`}>
      <g transform={facePatchTransform}>
        <path d={FACE_PATCH_PATH} fill="#fefbf5" />
      </g>
      <g transform={featuresTransform}>
        <ellipse cx="-28.7" cy="13.5" fill="#facbbb" rx="6.3" ry="3.9" />
        <ellipse cx="28.3" cy="12.4" fill="#facbbb" rx="6.3" ry="3.9" />
        <g transform="translate(-17.6 0)">
          <path
            d={leftEyePath.d}
            fill="none"
            stroke="#1b1b1d"
            stroke-linecap="round"
            stroke-width={leftEyePath.strokeWidth}
          />
        </g>
        <g transform="translate(17.6 0)">
          <path
            d={rightEyePath.d}
            fill="none"
            stroke="#1b1b1d"
            stroke-linecap="round"
            stroke-width={rightEyePath.strokeWidth}
          />
        </g>
      </g>
    </g>
    <circle cx="75.8" cy="22.1" fill="#4188cf" r="13.1" />
    <path d={CROWN_PATH} fill="#3173b8" />
    <g
      clip-path={`url(#${crownClipId})`}
      fill="none"
      stroke="#2964a7"
      stroke-linecap="round"
      stroke-width="2.6"
    >
      {#each CROWN_RIBS as d (d)}
        <path {d} />
      {/each}
    </g>
    <path d={BRIM_PATH} fill="#529ade" />
    <g
      clip-path={`url(#${brimClipId})`}
      fill="none"
      stroke="#4087cc"
      stroke-linecap="round"
      stroke-width="2.2"
    >
      {#each BRIM_RIBS as d (d)}
        <path {d} />
      {/each}
    </g>
  </g>
</svg>

<style>
  .penguin-svg {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    overflow: visible;
    clip-path: inset(-20% 0 0 0);
  }
</style>
