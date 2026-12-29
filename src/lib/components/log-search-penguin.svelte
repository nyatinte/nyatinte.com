<script module lang="ts">
  import type { SearchStatus } from "../search/types";

  export type AvatarRenderStatus = "ready" | "lost" | "unavailable" | "error";

  export type LogSearchPenguinProps = {
    onRenderStatus?: (status: AvatarRenderStatus) => void;
    size?: number;
    status: SearchStatus;
  };

  const BODY_PATH =
    "M 35 42 C 50 33 78 39 93 54 C 101 66 102 80 98 92 C 93 106 80 112 62 112 C 44 112 27 107 22 93 C 18 81 24 56 35 42 Z";
  const FACE_PATH =
    "M 0 -13 C -4.6 -13 -6.6 -22 -14 -22 C -22.5 -22 -28.5 -12.5 -29 2 C -29.5 15.2 -18.8 23 0 23 C 18.8 23 29.5 15.2 29 2 C 28.5 -12.5 22.5 -22 14 -22 C 6.6 -22 4.6 -13 0 -13 Z";
  const CROWN_PATH = "M -27 -1 C -24 -16 -13 -22 0 -22 C 13 -22 24 -16 27 -1 Z";
  const CROWN_RIBS_PATH =
    "M -7 -18 C -12 -14.5 -14.5 -10 -15.5 -6 M -2.5 -19.2 C -4.2 -15 -5.2 -10.5 -5.6 -6.5 M 2.5 -19.2 C 4.2 -15 5.2 -10.5 5.6 -6.5 M 7 -18 C 12 -14.5 14.5 -10 15.5 -6";
  const BRIM_PATH =
    "M -32 5 C -33.5 2 -32.5 -4 -29.5 -6.5 C -18 -10.5 18 -10.5 29.5 -6.5 C 32.5 -4 33.5 2 32 5 C 30.5 6.8 28.5 6.5 26 5.2 C 13 1.4 -13 1.4 -26 5.2 C -28.5 6.5 -30.5 6.8 -32 5 Z";
  const BRIM_RIBS_PATH =
    "M -26.4 -4.5 L -25.4 2 M -19.8 -5.6 L -19.2 1 M -13.1 -6.5 L -12.8 0.2 M -6.5 -7 L -6.4 -0.3 M 0 -7.1 L 0 -0.4 M 6.5 -7 L 6.4 -0.3 M 13.1 -6.5 L 12.8 0.2 M 19.8 -5.6 L 19.2 1 M 26.4 -4.5 L 25.4 2";
  const WINK_PATH = "M -4.2 1.2 Q 0 -3.4 4.2 1.2";
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import {
    createPenguinMotion,
    formatBodyTransform,
    formatFaceTransform,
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
  const eyeScaleY = $derived(
    Math.max(0.16, pose.open * (1 - 0.32 * pose.concern)),
  );
  const leftEyeTransform = $derived(
    `translate(-12.5 -5.5) rotate(${48 * pose.concern}) scale(1 ${eyeScaleY})`,
  );
  const rightCapsuleScaleY = $derived(
    pose.wink > 0 ? Math.max(0.16, 1 - pose.wink / 0.35) : eyeScaleY,
  );
  const rightEyeTransform = $derived(
    `translate(12.5 -5.5) rotate(${-48 * pose.concern}) scale(1 ${rightCapsuleScaleY})`,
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
      <use href={`#${cheekId}`} x="-20" y="4.5" />
      <use href={`#${cheekId}`} x="20" y="4.5" />
      <use href={`#${eyeId}`} transform={leftEyeTransform} />
      {#if pose.wink > 0.35}
        <path
          d={WINK_PATH}
          fill="none"
          stroke="#1b1b1d"
          stroke-linecap="round"
          stroke-width="2.4"
          transform="translate(12.5 -5.5)"
        />
      {:else}
        <use href={`#${eyeId}`} transform={rightEyeTransform} />
      {/if}
    </g>
    <g transform="translate(65 46) rotate(20)">
      <circle cx="0" cy="-29" fill="#418ed6" r="9.4" />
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
