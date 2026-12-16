<script lang="ts">
  import { page } from "$app/state";
  import { onMount } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import PageMeta from "../../lib/components/page-meta.svelte";
  import {
    GRID_CELL_PX,
    GRID_MAX_X,
    GRID_MAX_Y,
    GRID_MIN_X,
    GRID_MIN_Y,
    MAX_FRAME_DT_MS,
  } from "../../lib/pogo/constants";
  import { createCameraState } from "../../lib/pogo/camera";
  import type { Point2D } from "../../lib/pogo/coords";
  import {
    applyPogoInput,
    controlFromKeyboard,
    idlePogoInputMachine,
    pogoInputState,
    type PogoControl,
    type PogoInputEvent,
  } from "../../lib/pogo/input";
  import {
    idleRunTimer,
    readBestTimeMs,
    stepRunTimer,
    writeBestTimeIfBetter,
  } from "../../lib/pogo/run-timer";
  import type { PogoSimulation } from "../../lib/pogo/simulate-types";
  import { mergeTune, type PogoTuneOverrides } from "../../lib/pogo/tune";
  import type { PageProps } from "./$types";
  import PogoClear from "./pogo-clear.svelte";
  import PogoHud from "./pogo-hud.svelte";
  import PogoSky from "./pogo-sky.svelte";
  import { createBoostBurstState, stepBoostBurst } from "./pogo-burst";
  import PogoSparks from "./pogo-sparks.svelte";
  import PogoStage from "./pogo-stage.svelte";
  import PogoTouchControls from "./pogo-touch-controls.svelte";
  import { applyTransforms } from "./pogo-transforms";
  import PogoTuneGate from "./pogo-tune-gate.svelte";
  import {
    GOAL_ZONE,
    SPAWN,
    STAGE_BOUNDS,
    STAGE_HEIGHT,
    STAGE_TERRAIN,
    STAGE_WIDTH,
  } from "./stage-layout";
  import "./pogo.css";
  let { data }: PageProps = $props();
  const debugEnabled = $derived(page.url.searchParams.get("debug") === "1");
  const tuneEnabled = $derived(
    debugEnabled || page.url.searchParams.get("tune") === "1",
  );
  let viewportEl: HTMLDivElement | undefined = $state();
  let worldEl: HTMLDivElement | undefined = $state();
  let bodyEl: HTMLDivElement | undefined = $state();
  let stickEl: HTMLDivElement | undefined = $state();
  let tipEl: HTMLDivElement | undefined = $state();
  let sparksEl: HTMLDivElement | undefined = $state();
  let boostReady = $state(false);
  let boostLaunchCount = $state(0);
  let boostBurst = $state(createBoostBurstState());
  let ouch = $state(false);
  let reachedGoal = $state(false);
  let physicsStepCount = $state(0);
  let debugPolygons: ReadonlyArray<ReadonlyArray<Point2D>> = $state([]);
  let ready = $state(false);
  let loadFailed = $state(false);
  let tuneOverrides: PogoTuneOverrides = $state({});
  const tunables = $derived(mergeTune(tuneOverrides));
  let runTimer = $state(idleRunTimer());
  let bestTimeMs = $state<number | null>(null);
  let lastResetCount = 0;
  let simulation: PogoSimulation | null = null;
  function applyTune(next: PogoTuneOverrides): void {
    tuneOverrides = next;
    simulation?.setTune(next);
  }
  function respawnSimulation(): void {
    if (!simulation) {
      return;
    }
    simulation.respawn();
    runTimer = idleRunTimer();
    const snapshot = simulation.step(0, pogoInputState(machine));
    lastResetCount = snapshot.resetCount;
    boostLaunchCount = snapshot.boostLaunchCount;
    boostBurst = createBoostBurstState(snapshot.boostLaunchCount);
    reachedGoal = snapshot.reachedGoal;
  }
  const pressedKeys = new SvelteSet<string>();
  let machine = $state(idlePogoInputMachine());
  function applyKeyboard(control: PogoControl, pressed: boolean): void {
    machine = applyPogoInput(machine, { control, pressed, source: "keyboard" });
  }
  function handleKey(event: KeyboardEvent, pressed: boolean): void {
    if (pressed && (event.ctrlKey || event.metaKey || event.altKey)) {
      return;
    }
    if (event.code === "Space" || event.code.startsWith("Arrow")) {
      event.preventDefault();
    }
    if (pressed && event.code === "KeyR" && !event.repeat && simulation) {
      respawnSimulation();
      return;
    }
    const control = controlFromKeyboard(event.code);
    if (control) {
      applyKeyboard(control, pressed);
      return;
    }
    if (pressed) {
      pressedKeys.add(event.code);
    } else {
      pressedKeys.delete(event.code);
    }
  }
  function handleButtonEvent(event: PogoInputEvent): void {
    machine = applyPogoInput(machine, event);
  }
  function handleWindowBlur(): void {
    if (!document.hasFocus()) {
      pressedKeys.clear();
      machine = idlePogoInputMachine();
    }
  }
  onMount(() => {
    if (!viewportEl || !worldEl || !bodyEl || !stickEl || !tipEl || !sparksEl) {
      return;
    }
    const currentViewport = viewportEl;
    const currentWorld = worldEl;
    const currentBody = bodyEl;
    const currentStick = stickEl;
    const currentTip = tipEl;
    const currentSparks = sparksEl;
    let disposed = false;
    let rafId = 0;
    let lastTimestamp = 0;
    const camera = createCameraState(SPAWN);
    const rig = {
      body: currentBody,
      sparks: currentSparks,
      stick: currentStick,
      tip: currentTip,
      viewport: currentViewport,
      world: currentWorld,
    };
    async function start(): Promise<void> {
      currentWorld.style.transform = "none";
      try {
        const { createPogoSimulation } =
          await import("../../lib/pogo/simulate");
        const sim = await createPogoSimulation({
          goalZone: GOAL_ZONE,
          spawn: SPAWN,
          stageBounds: STAGE_BOUNDS,
          terrain: [STAGE_TERRAIN],
        });
        if (disposed) {
          sim.destroy();
          return;
        }
        simulation = sim;
        sim.setTune(tuneOverrides);
        debugPolygons = sim.getTerrainPolylines();
        bestTimeMs = readBestTimeMs();
        const initSnapshot = sim.step(0, pogoInputState(machine));
        lastResetCount = initSnapshot.resetCount;
        boostLaunchCount = initSnapshot.boostLaunchCount;
        boostBurst = createBoostBurstState(initSnapshot.boostLaunchCount);
        ready = true;
        const tick = (timestamp: number): void => {
          if (disposed) {
            return;
          }
          const dtMs = lastTimestamp === 0 ? 0 : timestamp - lastTimestamp;
          lastTimestamp = timestamp;
          const clampedDtMs = Math.min(MAX_FRAME_DT_MS, Math.max(0, dtMs));
          const input = pogoInputState(machine);
          const snapshot = sim.step(dtMs, input);
          const inputActive = input.jump || input.left || input.right;
          const reset = snapshot.resetCount !== lastResetCount;
          lastResetCount = snapshot.resetCount;
          const nextTimer = stepRunTimer(runTimer, {
            dtMs: clampedDtMs,
            inputActive,
            reachedGoal: snapshot.reachedGoal,
            reset,
          });
          if (!runTimer.frozen && nextTimer.frozen) {
            bestTimeMs = writeBestTimeIfBetter(nextTimer.elapsedMs, bestTimeMs);
          }
          runTimer = nextTimer;
          boostReady = snapshot.boostReady;
          boostLaunchCount = snapshot.boostLaunchCount;
          boostBurst = stepBoostBurst(
            boostBurst,
            snapshot.boostLaunchCount,
            clampedDtMs,
          );
          ouch = snapshot.ouch;
          reachedGoal = snapshot.reachedGoal;
          physicsStepCount = snapshot.physicsStepCount;
          applyTransforms(
            rig,
            camera,
            pressedKeys,
            snapshot,
            clampedDtMs / 1000,
          );
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        loadFailed = true;
      }
    }
    void start();
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      simulation?.destroy();
      simulation = null;
    };
  });
</script>

<svelte:window
  onblur={handleWindowBlur}
  onkeydown={(event) => handleKey(event, true)}
  onkeyup={(event) => handleKey(event, false)}
/>
<PageMeta
  canonicalUrl={data.canonicalUrl}
  description="Pogostuck 風の 285° ブースト・自動バウンド物理 PoC"
  image={data.image}
  ogTitle="ポゴ PoC"
  title="ポゴ — nyatinte"
/>
<main class="pogo-page">
  <PogoHud
    {boostReady}
    {debugEnabled}
    elapsedMs={runTimer.elapsedMs}
    {bestTimeMs}
    onRespawn={respawnSimulation}
    {physicsStepCount}
  />
  <PogoTuneGate
    enabled={tuneEnabled}
    onChange={(patch) => applyTune({ ...tuneOverrides, ...patch })}
    onReset={() => applyTune({})}
    values={tunables}
  />
  <div
    aria-label="ポゴ物理ステージ"
    bind:this={viewportEl}
    class="pogo-viewport"
    data-boost-launch-count={boostLaunchCount}
  >
    <PogoSky />
    {#if reachedGoal}
      <PogoClear {bestTimeMs} elapsedMs={runTimer.elapsedMs} />
    {/if}
    {#if !ready}
      <p
        class="pogo-loading"
        role={loadFailed ? "alert" : "status"}
        aria-live="polite"
      >
        {loadFailed
          ? "物理エンジンを読み込めませんでした。再読み込みしてください。"
          : "物理エンジンを読み込み中..."}
      </p>
    {/if}
    <div
      bind:this={worldEl}
      class="pogo-world"
      id="world"
      style:block-size="{STAGE_HEIGHT}px"
      style:inline-size="{STAGE_WIDTH}px"
    >
      <div
        aria-hidden="true"
        class="pogo-grid"
        style:background-size="{GRID_CELL_PX}px {GRID_CELL_PX}px"
        style:block-size="{GRID_MAX_Y - GRID_MIN_Y}px"
        style:inline-size="{GRID_MAX_X - GRID_MIN_X}px"
        style:inset-block-start="{GRID_MIN_Y}px"
        style:inset-inline-start="{GRID_MIN_X}px"
      ></div>
      <PogoStage debugPolygons={debugEnabled ? debugPolygons : []} />
      <div aria-hidden="true" bind:this={sparksEl} class="pogo-sparks-anchor">
        <PogoSparks
          active={boostReady}
          burstActive={boostBurst.active}
          burstId={boostBurst.burstId}
        />
      </div>
      <div
        bind:this={tipEl}
        class="pogo-tip"
        data-boost-ready={boostReady}
        data-ouch={ouch}
      ></div>
      <div
        bind:this={stickEl}
        class="pogo-stick"
        data-boost-ready={boostReady}
        data-ouch={ouch}
      ></div>
      <div
        bind:this={bodyEl}
        class="pogo-body"
        data-boost-ready={boostReady}
        data-ouch={ouch}
      ></div>
    </div>
  </div>
  <PogoTouchControls onEvent={handleButtonEvent} />
</main>
