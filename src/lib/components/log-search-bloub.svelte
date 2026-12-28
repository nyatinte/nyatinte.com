<script module lang="ts">
  import {
    defineColor,
    defineShape,
    type RenderStatus,
  } from "@meowsora/bloub-svelte";
  import type { SearchStatus } from "../search/types";

  export type LogSearchBloubProps = {
    onRenderStatus?: (status: RenderStatus) => void;
    size?: number;
    status: SearchStatus;
  };

  function penguinRadius(angle: number): number {
    const s = Math.sin(angle);
    const c2 = Math.cos(angle) ** 2;
    const upperPinch = Math.exp(-((s + 0.42) ** 2) / 0.14) * c2 * 0.1;
    const lowerBelly = Math.exp(-((s - 0.35) ** 2) / 0.28) * c2 * 0.12;
    const flatBottom = Math.max(0, s - 0.6) ** 2 * 0.65;
    return 0.95 - upperPinch + lowerBelly - flatBottom;
  }

  const penguinShape = defineShape({
    faceY: -0.14,
    name: "penguin",
    radius: penguinRadius,
    travel: [0.56, 0.5],
  });

  const penguinColor = defineColor({
    body: "#2b2f33",
    dark: { body: "#eff5f3", eyes: "#2b2f33" },
    eyes: "#ffffff",
    name: "penguin",
  });
</script>

<script lang="ts">
  import { BloubBot, defineAction } from "@meowsora/bloub-svelte";
  import { onMount } from "svelte";
  import { type HomeTheme, readAppliedHomeTheme } from "../home-theme";

  const squishAction = defineAction({
    duration: 0.56,
    handoff: 0.12,
    name: "squish",
    pose(_progress, p) {
      const press = p.bump(0, 0.16, 0.22, 0.48);
      const rebound = p.bump(0.32, 0.52, 0.54, 0.78);
      const settle = p.bump(0.66, 0.8, 0.82, 1);
      p.move({
        ground: 1,
        squash: 0.28 * press - 0.12 * rebound + 0.045 * settle,
      });
    },
    protectBlink: { until: 0.75 },
    takeover: 0.9,
  });

  let { onRenderStatus, size = 56, status }: LogSearchBloubProps = $props();

  function readTheme(): HomeTheme {
    return (
      readAppliedHomeTheme() ??
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    );
  }

  let theme = $state<HomeTheme>(readTheme());
  let reducedMotion = $state(
    matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  let bot: ReturnType<typeof BloubBot> | undefined;
  let previousStatus: SearchStatus | null = null;

  const bloubState = $derived(status === "loading" ? "think" : "idle");
  const bloubExpression = $derived(status === "empty" ? "concern" : "natural");

  function updateTheme() {
    theme = readTheme();
  }

  onMount(() => {
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, {
      attributeFilter: ["data-home-theme"],
      attributes: true,
    });

    const colorSchemeQuery = matchMedia("(prefers-color-scheme: dark)");
    colorSchemeQuery.addEventListener("change", updateTheme);

    const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
    };
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      observer.disconnect();
      colorSchemeQuery.removeEventListener("change", updateTheme);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  });

  $effect(() => {
    const current = status;
    const shouldSkipMotion = reducedMotion;
    if (
      current === "ready" &&
      previousStatus !== "ready" &&
      !shouldSkipMotion
    ) {
      bot?.play("wink");
    }
    previousStatus = current;
  });

  export function squish() {
    if (!reducedMotion) {
      bot?.play(squishAction);
    }
  }
</script>

<BloubBot
  bind:this={bot}
  color={penguinColor}
  expression={bloubExpression}
  material="flat"
  {onRenderStatus}
  paused={reducedMotion}
  shape={penguinShape}
  {size}
  state={bloubState}
  {theme}
/>
