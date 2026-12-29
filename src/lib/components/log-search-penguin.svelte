<script module lang="ts">
  import type { SearchStatus } from "../search/types";

  export type AvatarRenderStatus = "ready" | "lost" | "unavailable" | "error";

  export type LogSearchPenguinProps = {
    onRenderStatus?: (status: AvatarRenderStatus) => void;
    size?: number;
    status: SearchStatus;
  };

  const FACE_PATH =
    "M -0.4 -17 C -4.5 -17 -6.1 -24.2 -12.7 -24.2 C -21.6 -24.2 -27.8 -13.9 -27.8 -0.9 C -27.8 14.9 -16.6 25.6 0.4 25.6 C 17 25.6 27.7 15 27.7 -0.6 C 27.7 -14.1 21 -24.7 11.9 -24.7 C 5.3 -24.7 3.8 -17 -0.4 -17 Z";
  const CROWN_PATH =
    "M 27.6 41 C 28 26.2 45.2 15.8 55.6 15.8 C 66.2 15.8 83.4 26.2 84.4 41 Z";
  const BRIM_PATH =
    "M 23.3 51.5 C 22.8 47.2 23.7 42 26.3 39.2 C 34.7 36.4 45.3 33.5 56.3 33.5 C 67.3 33.5 77.9 36.4 86.3 39.2 C 88.9 42 89.8 47.2 89.3 51.5 C 89.1 53.6 87.7 54.5 86.1 53.8 C 77.3 48.5 67.3 47 56.3 47 C 45.3 47 35.3 48.5 26.5 53.8 C 24.9 54.5 23.5 53.6 23.3 51.5 Z";
  const BRIM_RIBS_PATH =
    "M 30.3 39.7 L 30.3 50 M 38.8 37.4 L 38.8 47 M 47.3 35.9 L 47.3 45.6 M 56.3 35.3 L 56.3 45.2 M 65.3 35.9 L 65.3 45.6 M 73.8 37.4 L 73.8 47 M 82.3 39.7 L 82.3 50";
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
    `translate(-9.65 -6.4) rotate(${44 * pose.concern}) scale(1 ${eyeScaleY})`,
  );
  const rightCapsuleScaleY = $derived(
    pose.wink > 0 ? Math.max(0.16, 1 - pose.wink / 0.35) : eyeScaleY,
  );
  const rightEyeTransform = $derived(
    `translate(11.45 -7.3) rotate(${-44 * pose.concern}) scale(1 ${rightCapsuleScaleY})`,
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
    <circle class="penguin-body" cx="60" cy="75.5" fill="#2c2b30" r="38" />
    <g transform={faceTransform}>
      <path d={FACE_PATH} fill="#fffefc" />
      <use href={`#${cheekId}`} x="-16.9" y="3.5" />
      <use
        href={`#${cheekId}`}
        transform="translate(19.2 1.9) scale(0.95 0.96)"
      />
      <use href={`#${eyeId}`} transform={leftEyeTransform} />
      {#if pose.wink > 0.35}
        <path
          d={WINK_PATH}
          fill="none"
          stroke="#1a1b1e"
          stroke-linecap="round"
          stroke-width="2.4"
          transform="translate(11.45 -7.3)"
        />
      {:else}
        <use href={`#${eyeId}`} transform={rightEyeTransform} />
      {/if}
    </g>
  </g>
  <g transform={hatTransform}>
    <circle cx="54.4" cy="13.6" fill="#4172c2" r="9.5" />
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

  .penguin-body {
    stroke: light-dark(rgb(92 104 118 / 0%), #5c6876);
    stroke-width: 2.2;
    transition: stroke var(--home-theme-duration) var(--home-theme-easing);
  }
</style>
