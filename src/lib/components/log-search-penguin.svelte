<script module lang="ts">
  import type { SearchStatus } from "../search/types";

  export type AvatarRenderStatus = "ready" | "lost" | "unavailable" | "error";

  export type LogSearchPenguinProps = {
    onRenderStatus?: (status: AvatarRenderStatus) => void;
    size?: number;
    status: SearchStatus;
  };

  const FACE_PATH =
    "M 0 -17 C -4.2 -17 -5.5 -24.7 -12.1 -24.7 C -21.1 -24.7 -27.8 -13.9 -27.8 -0.7 C -27.8 15 -16.6 25.6 0 25.6 C 16.6 25.6 27.8 15 27.8 -0.7 C 27.8 -13.9 21.1 -24.7 12.1 -24.7 C 5.5 -24.7 4.2 -17 0 -17 Z";
  const CROWN_PATH = "M 31 41 C 31 27 50 16.4 60 16.4 C 70 16.4 89 27 89 41 Z";
  const BRIM_PATH =
    "M 27 51.5 C 26.5 47.2 27.4 42 30 39.2 C 38.4 36.4 49 33.5 60 33.5 C 71 33.5 81.6 36.4 90 39.2 C 92.6 42 93.5 47.2 93 51.5 C 92.8 53.6 91.4 54.5 89.8 53.8 C 81 48.5 71 47 60 47 C 49 47 39 48.5 30.2 53.8 C 28.6 54.5 27.2 53.6 27 51.5 Z";
  const BRIM_RIBS_PATH =
    "M 34 39.7 L 34 50 M 42.5 37.4 L 42.5 47 M 51 35.9 L 51 45.6 M 60 35.3 L 60 45.2 M 69 35.9 L 69 45.6 M 77.5 37.4 L 77.5 47 M 86 39.7 L 86 50";
  const WINK_PATH = "M -3.2 1.2 Q 0 -3.4 3.2 1.2";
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
    `translate(-10.55 -6.8) rotate(${44 * pose.concern}) scale(1 ${eyeScaleY})`,
  );
  const rightCapsuleScaleY = $derived(
    pose.wink > 0 ? Math.max(0.16, 1 - pose.wink / 0.35) : eyeScaleY,
  );
  const rightEyeTransform = $derived(
    `translate(10.55 -6.8) rotate(${-44 * pose.concern}) scale(1 ${rightCapsuleScaleY})`,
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
      fill="#1a1b1e"
      height="12.6"
      rx="3.3"
      width="6.6"
      x="-3.3"
      y="-6.3"
    />
    <ellipse id={cheekId} fill="#ffb8c6" rx="4.05" ry="3" />
  </defs>
  <g transform={bodyTransform}>
    <circle cx="60" cy="75.5" fill="#2c2b30" r="38" />
    <g transform={faceTransform}>
      <path d={FACE_PATH} fill="#fffefc" />
      <use href={`#${cheekId}`} x="-18.1" y="2.6" />
      <use href={`#${cheekId}`} x="18.1" y="2.6" />
      <use href={`#${eyeId}`} transform={leftEyeTransform} />
      {#if pose.wink > 0.35}
        <path
          d={WINK_PATH}
          fill="none"
          stroke="#1a1b1e"
          stroke-linecap="round"
          stroke-width="2.4"
          transform="translate(10.55 -6.8)"
        />
      {:else}
        <use href={`#${eyeId}`} transform={rightEyeTransform} />
      {/if}
    </g>
  </g>
  <g transform={hatTransform}>
    <circle cx="60" cy="14.6" fill="#4172c2" r="9.5" />
    <path d={CROWN_PATH} fill="#3f70c1" />
    <path d={BRIM_PATH} fill="#3062b5" />
    <path
      d={BRIM_RIBS_PATH}
      fill="none"
      stroke="#25529f"
      stroke-linecap="round"
      stroke-width="1.2"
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
