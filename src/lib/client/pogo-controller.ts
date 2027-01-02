import {
  BOOST_BURST_DURATION_MS,
  BOOST_BURST_PARTICLE_COUNT,
  FIXED_STEP_HZ,
} from "../pogo/constants";
import type { Point2D } from "../pogo/coords";
import {
  applyPogoInput,
  bindPointer,
  controlFromKeyboard,
  idlePogoInputMachine,
  pogoInputState,
  unbindPointer,
  type PogoControl,
  type PogoInputMachine,
  type PogoPointerBinds,
} from "../pogo/input";
import {
  createBoostBurstState,
  stepBoostBurst,
  type BoostBurstState,
} from "../pogo/pogo-burst";
import { startPogoSession } from "../pogo/pogo-session";
import {
  createViewportMetrics,
  type PogoRigElements,
} from "../pogo/pogo-transforms";
import {
  formatRunTime,
  idleRunTimer,
  readBestTimeMs,
  stepRunTimer,
  writeBestTimeIfBetter,
  type RunTimerState,
} from "../pogo/run-timer";
import type { PogoSimulation, PogoSnapshot } from "../pogo/simulate-types";
import { mergeTune, type PogoTuneOverrides } from "../pogo/tune";
import type { PogoTuneUi } from "./pogo-tune-ui";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const SPARK_INDICES = [0, 1, 2, 3, 4, 5, 6, 7];
const BURST_INDICES = Array.from(
  { length: BOOST_BURST_PARTICLE_COUNT },
  (_, index) => index,
);

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`pogo: ${selector} が見つかりません`);
  }
  return element;
}

function isPogoControl(value: string | undefined): value is PogoControl {
  return value === "left" || value === "right" || value === "jump";
}

function createSparkSpan(index: number): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = "pogo-spark";
  span.style.setProperty("--spark-index", String(index));
  return span;
}

function createBurstSpan(index: number): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = "pogo-burst-spark";
  span.style.setProperty("--burst-count", String(BOOST_BURST_PARTICLE_COUNT));
  span.style.setProperty("--burst-duration", `${BOOST_BURST_DURATION_MS}ms`);
  span.style.setProperty("--burst-index", String(index));
  return span;
}

export function mountPogoPage(): () => void {
  const viewport = requireElement<HTMLDivElement>(".pogo-viewport");
  const world = requireElement<HTMLDivElement>(".pogo-world");
  const body = requireElement<HTMLDivElement>(".pogo-body");
  const stick = requireElement<HTMLDivElement>(".pogo-stick");
  const tip = requireElement<HTMLDivElement>(".pogo-tip");
  const sparks = requireElement<HTMLDivElement>(".pogo-sparks-anchor");
  const canvas3d = requireElement<HTMLCanvasElement>(".pogo-canvas-3d");
  const stage = requireElement<SVGSVGElement>(".pogo-stage");
  const status = requireElement<HTMLDivElement>(".pogo-status");
  const badge = requireElement<HTMLSpanElement>(".pogo-badge");
  const timer = requireElement<HTMLSpanElement>(".pogo-timer");
  const best = requireElement<HTMLSpanElement>(".pogo-best");
  const loading = requireElement<HTMLParagraphElement>(".pogo-loading");
  const resetButton = requireElement<HTMLButtonElement>(".pogo-reset");
  const sparksRoot = requireElement<HTMLDivElement>(".pogo-sparks");
  const clearTemplate = requireElement<HTMLTemplateElement>(
    "#pogo-clear-template",
  );
  const touchButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-pogo-touch]"),
  );

  const params = new URLSearchParams(window.location.search);
  const debugEnabled = params.get("debug") === "1";
  const tuneEnabled = debugEnabled || params.get("tune") === "1";

  const metrics = createViewportMetrics(viewport);
  const pressedKeys = new Set<string>();
  let machine: PogoInputMachine = idlePogoInputMachine();
  let binds: PogoPointerBinds = new Map();
  let simulation: PogoSimulation | null = null;
  let runTimer: RunTimerState = idleRunTimer();
  let bestTimeMs: number | null = null;
  let lastResetCount = 0;
  let tuneOverrides: PogoTuneOverrides = {};
  let tuneUi: PogoTuneUi | null = null;
  let burst: BoostBurstState = createBoostBurstState();
  let render3dReady = false;
  let counter: HTMLSpanElement | null = null;
  let clearOverlay: HTMLElement | null = null;
  let clearTime: HTMLElement | null = null;
  let clearBest: HTMLElement | null = null;

  const frame = {
    boostLaunchCount: 0,
    boostReady: false,
    ouch: false,
    physicsStepCount: 0,
    reachedGoal: false,
  };
  const written = {
    bestText: "",
    boostLaunchCount: 0,
    boostReady: false,
    counterText: "",
    ouch: false,
    reachedGoal: false,
    render3dReady: false,
    timerText: "",
  };
  let sparksActive = false;
  let burstSparksActive = false;
  let burstSparksId = -1;
  let sparkNodes: Array<HTMLSpanElement> = [];
  let burstNodes: Array<HTMLSpanElement> = [];

  if (debugEnabled) {
    counter = document.createElement("span");
    counter.className = "pogo-counter";
    status.insertBefore(counter, null);
  }

  function renderSparks(): void {
    if (sparksActive !== frame.boostReady) {
      sparksActive = frame.boostReady;
      sparksRoot.dataset.active = String(sparksActive);
      for (const node of sparkNodes) {
        node.remove();
      }
      sparkNodes = sparksActive ? SPARK_INDICES.map(createSparkSpan) : [];
      for (let index = sparkNodes.length - 1; index >= 0; index -= 1) {
        sparksRoot.insertBefore(sparkNodes[index], sparksRoot.firstChild);
      }
    }

    if (!burst.active) {
      if (burstSparksActive) {
        burstSparksActive = false;
        sparksRoot.dataset.burstActive = "false";
        for (const node of burstNodes) {
          node.remove();
        }
        burstNodes = [];
      }
      return;
    }

    if (!burstSparksActive) {
      burstSparksActive = true;
      sparksRoot.dataset.burstActive = "true";
    }
    if (burstSparksId === burst.burstId) {
      return;
    }
    burstSparksId = burst.burstId;
    for (const node of burstNodes) {
      node.remove();
    }
    burstNodes = BURST_INDICES.map(createBurstSpan);
    for (const node of burstNodes) {
      sparksRoot.insertBefore(node, null);
    }
  }

  function renderClearOverlay(): void {
    if (!frame.reachedGoal) {
      clearOverlay?.remove();
      clearOverlay = null;
      clearTime = null;
      clearBest = null;
      return;
    }
    if (clearOverlay) {
      return;
    }
    const fragment = clearTemplate.content.cloneNode(true) as DocumentFragment;
    clearOverlay = fragment.querySelector<HTMLElement>(".pogo-clear");
    clearTime = fragment.querySelector<HTMLElement>("[data-pogo-clear-time]");
    clearBest = fragment.querySelector<HTMLElement>("[data-pogo-clear-best]");
    viewport.insertBefore(fragment, world);
  }

  function renderClearText(): void {
    if (!clearTime || !clearBest) {
      return;
    }
    const timeText = `タイム ${formatRunTime(runTimer.elapsedMs)}`;
    if (clearTime.textContent !== timeText) {
      clearTime.textContent = timeText;
    }
    if (bestTimeMs !== null) {
      const bestText = `ベスト ${formatRunTime(bestTimeMs)}`;
      if (clearBest.textContent !== bestText) {
        clearBest.textContent = bestText;
        clearBest.hidden = false;
      }
    }
  }

  function renderHud(): void {
    const timerText = formatRunTime(runTimer.elapsedMs);
    if (written.timerText !== timerText) {
      written.timerText = timerText;
      timer.textContent = timerText;
    }

    if (bestTimeMs !== null) {
      const bestText = `ベスト ${formatRunTime(bestTimeMs)}`;
      if (written.bestText !== bestText) {
        written.bestText = bestText;
        best.textContent = bestText;
        best.hidden = false;
      }
    }

    if (counter) {
      const counterText = `steps: ${frame.physicsStepCount} @ ${FIXED_STEP_HZ}Hz`;
      if (written.counterText !== counterText) {
        written.counterText = counterText;
        counter.textContent = counterText;
      }
    }

    if (written.boostReady !== frame.boostReady) {
      written.boostReady = frame.boostReady;
      badge.dataset.active = String(frame.boostReady);
      badge.textContent = frame.boostReady
        ? "BOOST READY (285°)"
        : "285° でブースト";
      body.dataset.boostReady = String(frame.boostReady);
      stick.dataset.boostReady = String(frame.boostReady);
      tip.dataset.boostReady = String(frame.boostReady);
    }

    if (written.ouch !== frame.ouch) {
      written.ouch = frame.ouch;
      body.dataset.ouch = String(frame.ouch);
      stick.dataset.ouch = String(frame.ouch);
      tip.dataset.ouch = String(frame.ouch);
    }

    if (written.boostLaunchCount !== frame.boostLaunchCount) {
      written.boostLaunchCount = frame.boostLaunchCount;
      viewport.dataset.boostLaunchCount = String(frame.boostLaunchCount);
    }

    renderSparks();

    if (written.reachedGoal !== frame.reachedGoal) {
      written.reachedGoal = frame.reachedGoal;
      renderClearOverlay();
    }
    renderClearText();

    if (written.render3dReady !== render3dReady) {
      written.render3dReady = render3dReady;
      viewport.dataset.renderMode = render3dReady ? "3d" : "2d";
      canvas3d.hidden = !render3dReady;
      body.hidden = render3dReady;
      stick.hidden = render3dReady;
      tip.hidden = render3dReady;
    }
  }

  function applyTune(next: PogoTuneOverrides): void {
    tuneOverrides = next;
    simulation?.setTune(next);
    tuneUi?.setValues(mergeTune(next));
  }

  function respawnSimulation(): void {
    if (!simulation) {
      return;
    }
    simulation.respawn();
    runTimer = idleRunTimer();
    const snapshot = simulation.step(0, pogoInputState(machine));
    lastResetCount = snapshot.resetCount;
    frame.boostLaunchCount = snapshot.boostLaunchCount;
    frame.reachedGoal = snapshot.reachedGoal;
    burst = createBoostBurstState(snapshot.boostLaunchCount);
    renderHud();
  }

  function renderDebugPolygons(
    polygons: ReadonlyArray<ReadonlyArray<Point2D>>,
  ): void {
    const anchor = stage.querySelector(".pogo-start-pad");
    for (const polygon of polygons) {
      const element = document.createElementNS(SVG_NAMESPACE, "polygon");
      element.setAttribute("class", "pogo-debug-terrain");
      element.setAttribute(
        "points",
        polygon.map((point) => `${point.x},${point.y}`).join(" "),
      );
      stage.insertBefore(element, anchor);
    }
  }

  function applyKeyboard(control: PogoControl, pressed: boolean): void {
    machine = applyPogoInput(machine, {
      control,
      pressed,
      source: "keyboard",
    });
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

  function handleWindowBlur(): void {
    if (!document.hasFocus()) {
      pressedKeys.clear();
      machine = idlePogoInputMachine();
    }
  }

  function setPressed(control: PogoControl, pressed: boolean): void {
    for (const button of touchButtons) {
      if (button.dataset.pogoTouch === control) {
        button.setAttribute("aria-pressed", String(pressed));
      }
    }
  }

  function pressTouch(
    event: PointerEvent,
    button: HTMLButtonElement,
    control: PogoControl,
  ): void {
    event.preventDefault();
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // Pointer Events: setPointerCapture throws if the pointerId is not active
    }
    const result = bindPointer(binds, event.pointerId, control);
    binds = result.binds;
    if (!result.event) {
      return;
    }
    setPressed(result.event.control, result.event.pressed);
    machine = applyPogoInput(machine, result.event);
  }

  function releaseTouch(event: PointerEvent, button: HTMLButtonElement): void {
    try {
      if (button.hasPointerCapture(event.pointerId)) {
        button.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Pointer Events: releasePointerCapture throws if the pointerId is not active
    }
    const result = unbindPointer(binds, event.pointerId);
    binds = result.binds;
    if (!result.event) {
      return;
    }
    setPressed(result.event.control, result.event.pressed);
    machine = applyPogoInput(machine, result.event);
  }

  const handleKeyDown = (event: KeyboardEvent): void => handleKey(event, true);
  const handleKeyUp = (event: KeyboardEvent): void => handleKey(event, false);

  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", handleWindowBlur);

  resetButton.addEventListener("click", () => {
    resetButton.blur();
    respawnSimulation();
  });

  for (const button of touchButtons) {
    const control = button.dataset.pogoTouch;
    if (!isPogoControl(control)) {
      continue;
    }
    button.addEventListener("pointerdown", (event) =>
      pressTouch(event, button, control),
    );
    button.addEventListener("pointerup", (event) =>
      releaseTouch(event, button),
    );
    button.addEventListener("pointercancel", (event) =>
      releaseTouch(event, button),
    );
    button.addEventListener("lostpointercapture", (event) =>
      releaseTouch(event, button),
    );
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  if (tuneEnabled) {
    void import("./pogo-tune-ui").then(({ mountPogoTuneUi }) => {
      tuneUi = mountPogoTuneUi({
        onChange: (patch) => applyTune({ ...tuneOverrides, ...patch }),
        onReset: () => applyTune({}),
        values: mergeTune(tuneOverrides),
      });
      viewport.parentElement?.insertBefore(tuneUi.element, viewport);
    });
  }

  const rig: PogoRigElements = {
    body,
    canvas3d,
    sparks,
    stick,
    tip,
    viewport: metrics.metrics,
    world,
  };

  const disposeSession = startPogoSession(rig, {
    getInput: () => pogoInputState(machine),
    getPressedKeys: () => pressedKeys,
    getTuneOverrides: () => tuneOverrides,
    onFrame(snapshot: PogoSnapshot, clampedDtMs: number): void {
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
      frame.boostReady = snapshot.boostReady;
      frame.boostLaunchCount = snapshot.boostLaunchCount;
      frame.ouch = snapshot.ouch;
      frame.reachedGoal = snapshot.reachedGoal;
      frame.physicsStepCount = snapshot.physicsStepCount;
      burst = stepBoostBurst(burst, snapshot.boostLaunchCount, clampedDtMs);
      renderHud();
    },
    onLoadFailed(): void {
      loading.setAttribute("role", "alert");
      loading.textContent =
        "物理エンジンを読み込めませんでした。再読み込みしてください。";
    },
    onReady(sim, polygons, initSnapshot): void {
      simulation = sim;
      if (debugEnabled) {
        renderDebugPolygons(polygons);
      }
      bestTimeMs = readBestTimeMs();
      lastResetCount = initSnapshot.resetCount;
      frame.boostLaunchCount = initSnapshot.boostLaunchCount;
      burst = createBoostBurstState(initSnapshot.boostLaunchCount);
      loading.remove();
      renderHud();
    },
    onRender3dState(active: boolean): void {
      render3dReady = active;
      renderHud();
    },
  });

  return () => {
    disposeSession();
    metrics.dispose();
    window.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("keyup", handleKeyUp);
    window.removeEventListener("blur", handleWindowBlur);
  };
}
