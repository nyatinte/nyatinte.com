<script module lang="ts">
  import type { RenderStatus } from "@meowsora/bloub-svelte";
  import type { SearchStatus } from "../search/types";

  export type LogSearchBloubProps = {
    onRenderStatus?: (status: RenderStatus) => void;
    size?: number;
    status: SearchStatus;
  };
</script>

<script lang="ts">
  import { BloubBot, defineAction } from "@meowsora/bloub-svelte";
  import { onMount } from "svelte";
  import {
    penguinColor,
    penguinConcern,
    penguinMaterial,
    penguinNatural,
    penguinShape,
  } from "./log-search-penguin";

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

  let materialFailed = $state(false);
  let reducedMotion = $state(
    matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  let bot = $state<ReturnType<typeof BloubBot>>();
  let previousStatus: SearchStatus | null = null;

  const bloubState = $derived(status === "loading" ? "think" : "idle");
  const bloubExpression = $derived(
    status === "empty" ? penguinConcern : penguinNatural,
  );

  function handleMaterialError() {
    materialFailed = true;
    onRenderStatus?.("error");
  }

  function handleRenderStatus(nextStatus: RenderStatus) {
    if (!materialFailed) {
      onRenderStatus?.(nextStatus);
    }
  }

  onMount(() => {
    const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
    };
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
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

{#if !materialFailed}
  <BloubBot
    bind:this={bot}
    color={penguinColor}
    expression={bloubExpression}
    material={penguinMaterial}
    onMaterialError={handleMaterialError}
    onRenderStatus={handleRenderStatus}
    paused={reducedMotion}
    shape={penguinShape}
    {size}
    state={bloubState}
  />
{/if}
