<script lang="ts">
  import { page } from "$app/state";
  import { onMount } from "svelte";
  import PageMeta from "../../lib/components/page-meta.svelte";
  import {
    GRID_CELL_PX,
    GRID_MAX_X,
    GRID_MAX_Y,
    GRID_MIN_X,
    GRID_MIN_Y,
    MODEL_CANVAS_SIZE_PX,
  } from "../../lib/pogo/constants";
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
  import { createBoostBurstState, stepBoostBurst } from "./pogo-burst";
  import PogoClear from "./pogo-clear.svelte";
  import PogoHud from "./pogo-hud.svelte";
  import { startPogoSession } from "./pogo-session";
  import PogoSky from "./pogo-sky.svelte";
  import PogoSparks from "./pogo-sparks.svelte";
  import PogoStage from "./pogo-stage.svelte";
  import PogoTouchControls from "./pogo-touch-controls.svelte";
  import PogoTuneGate from "./pogo-tune-gate.svelte";
  import { STAGE_HEIGHT, STAGE_WIDTH } from "./stage-layout";
  import "./pogo.css";
  import "./pogo-character.css";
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
  let canvas3dEl: HTMLCanvasElement | undefined = $state();
  let boostReady = $state(false);
  let boostLaunchCount = $state(0);
  let burstState = createBoostBurstState();
  let burstActive = $state(false);
  let burstId = $state(0);
  let ouch = $state(false);
  let reachedGoal = $state(false);
  let physicsStepCount = $state(0);
  let debugPolygons: ReadonlyArray<ReadonlyArray<Point2D>> = $state([]);
  let ready = $state(false);
  let loadFailed = $state(false);
  let render3dReady = $state(false);
  let tuneOverrides: PogoTuneOverrides = $state({});
  const tunables = $derived(mergeTune(tuneOverrides));
  let runTimer = idleRunTimer();
  let runElapsedMs = $state(0);
  let lastRunCentiseconds = 0;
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
    runElapsedMs = 0;
    lastRunCentiseconds = 0;
    const snapshot = simulation.step(0, pogoInputState(machine));
    lastResetCount = snapshot.resetCount;
    boostLaunchCount = snapshot.boostLaunchCount;
    burstState = createBoostBurstState(snapshot.boostLaunchCount);
    burstActive = false;
    burstId = 0;
    reachedGoal = snapshot.reachedGoal;
  }
  function createPressedKeys(): Set<string> {
    return new Set<string>();
  }
  const pressedKeys = createPressedKeys();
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
    return startPogoSession(
      {
        body: bodyEl,
        canvas3d: canvas3dEl,
        sparks: sparksEl,
        stick: stickEl,
        tip: tipEl,
        viewport: viewportEl,
        world: worldEl,
      },
      {
        getInput: () => pogoInputState(machine),
        getPressedKeys: () => pressedKeys,
        getTuneOverrides: () => tuneOverrides,
        onFrame: (snapshot, clampedDtMs) => {
          const input = pogoInputState(machine);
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
          const centiseconds = Math.floor(nextTimer.elapsedMs / 10);
          if (centiseconds !== lastRunCentiseconds) {
            lastRunCentiseconds = centiseconds;
            runElapsedMs = nextTimer.elapsedMs;
          }
          if (snapshot.boostReady !== boostReady) {
            boostReady = snapshot.boostReady;
          }
          if (snapshot.boostLaunchCount !== boostLaunchCount) {
            boostLaunchCount = snapshot.boostLaunchCount;
          }
          burstState = stepBoostBurst(
            burstState,
            snapshot.boostLaunchCount,
            clampedDtMs,
          );
          if (burstState.active !== burstActive) {
            burstActive = burstState.active;
          }
          if (burstState.burstId !== burstId) {
            burstId = burstState.burstId;
          }
          if (snapshot.ouch !== ouch) {
            ouch = snapshot.ouch;
          }
          if (snapshot.reachedGoal !== reachedGoal) {
            reachedGoal = snapshot.reachedGoal;
          }
          if (snapshot.physicsStepCount !== physicsStepCount) {
            physicsStepCount = snapshot.physicsStepCount;
          }
        },
        onLoadFailed: () => {
          loadFailed = true;
        },
        onReady: (sim, polygons, initSnapshot) => {
          simulation = sim;
          debugPolygons = polygons;
          bestTimeMs = readBestTimeMs();
          lastResetCount = initSnapshot.resetCount;
          boostLaunchCount = initSnapshot.boostLaunchCount;
          burstState = createBoostBurstState(initSnapshot.boostLaunchCount);
          burstActive = false;
          burstId = 0;
          ready = true;
        },
        onRender3dState: (active) => {
          render3dReady = active;
        },
      },
    );
  });
</script>

<svelte:window
  onblur={handleWindowBlur}
  onkeydown={(event) => handleKey(event, true)}
  onkeyup={(event) => handleKey(event, false)}
/>
<PageMeta
  canonicalUrl={data.canonicalUrl}
  description="ポゴの時間だ！"
  image={data.image}
  ogTitle="ポゴ"
  title="ポゴ — nyatinte"
/>
<main class="pogo-page">
  <PogoHud
    {boostReady}
    {debugEnabled}
    elapsedMs={runElapsedMs}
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
    role="region"
    class="pogo-viewport"
    data-boost-launch-count={boostLaunchCount}
    data-render-mode={render3dReady ? "3d" : "2d"}
  >
    <PogoSky />
    {#if reachedGoal}
      <PogoClear {bestTimeMs} elapsedMs={runElapsedMs} />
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
      <canvas
        aria-hidden="true"
        bind:this={canvas3dEl}
        class="pogo-canvas-3d"
        height={MODEL_CANVAS_SIZE_PX}
        hidden={!render3dReady}
        width={MODEL_CANVAS_SIZE_PX}
      ></canvas>
      <div aria-hidden="true" bind:this={sparksEl} class="pogo-sparks-anchor">
        <PogoSparks active={boostReady} {burstActive} {burstId} />
      </div>
      <div
        bind:this={tipEl}
        class="pogo-tip"
        data-boost-ready={boostReady}
        data-ouch={ouch}
        hidden={render3dReady}
      ></div>
      <div
        bind:this={stickEl}
        class="pogo-stick"
        data-boost-ready={boostReady}
        data-ouch={ouch}
        hidden={render3dReady}
      ></div>
      <div
        bind:this={bodyEl}
        class="pogo-body"
        data-boost-ready={boostReady}
        data-ouch={ouch}
        hidden={render3dReady}
      ></div>
    </div>
  </div>
  <PogoTouchControls onEvent={handleButtonEvent} />
</main>
