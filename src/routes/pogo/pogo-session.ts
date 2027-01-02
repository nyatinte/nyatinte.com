import { createCameraState } from "../../lib/pogo/camera";
import { MAX_FRAME_DT_MS, TIP_RADIUS } from "../../lib/pogo/constants";
import type { Point2D } from "../../lib/pogo/coords";
import type { PogoRenderer3D } from "../../lib/pogo/renderer-3d";
import type {
  PogoInputState,
  PogoSimulation,
  PogoSnapshot,
} from "../../lib/pogo/simulate-types";
import type { PogoTuneOverrides } from "../../lib/pogo/tune";
import {
  createPogoTransformApplier,
  createViewportMetrics,
  formatCanvas3dTransform,
  type PogoRigElements,
} from "./pogo-transforms";
import { GOAL_ZONE, SPAWN, STAGE_BOUNDS, STAGE_TERRAINS } from "./stage-layout";

export type PogoSessionCallbacks = {
  getInput(): PogoInputState;
  getPressedKeys(): ReadonlySet<string>;
  getTuneOverrides(): PogoTuneOverrides;
  onFrame(snapshot: PogoSnapshot, dtMs: number): void;
  onLoadFailed(): void;
  onReady(
    sim: PogoSimulation,
    polygons: ReadonlyArray<ReadonlyArray<Point2D>>,
    initSnapshot: PogoSnapshot,
  ): void;
  onRender3dState(ready: boolean): void;
};

export function startPogoSession(
  rig: PogoRigElements,
  callbacks: PogoSessionCallbacks,
): () => void {
  let disposed = false;
  let rafId = 0;
  let lastTimestamp = 0;
  let simulation: PogoSimulation | null = null;
  let renderer3d: PogoRenderer3D | null = null;
  let lastSnapshot: PogoSnapshot | null = null;
  const camera = createCameraState(SPAWN);
  const viewportMetrics = createViewportMetrics(rig.viewport);
  const applyTransforms = createPogoTransformApplier(rig, viewportMetrics);

  async function start3d(): Promise<void> {
    if (!rig.canvas3d) {
      return;
    }
    try {
      const { mountPogoRenderer3D } =
        await import("../../lib/pogo/renderer-3d");
      const mounted = await mountPogoRenderer3D(rig.canvas3d, {
        onContextLost: () => {
          if (!disposed) {
            callbacks.onRender3dState(false);
          }
        },
      });
      if (disposed) {
        mounted?.destroy();
        return;
      }
      if (!mounted) {
        callbacks.onRender3dState(false);
        return;
      }
      renderer3d = mounted;
      const initialTip = lastSnapshot?.tip ?? {
        x: SPAWN.x,
        y: SPAWN.y - TIP_RADIUS,
      };
      rig.canvas3d.style.transform = formatCanvas3dTransform(initialTip);
      if (lastSnapshot) {
        renderer3d.renderSnapshot(lastSnapshot);
      }
      callbacks.onRender3dState(true);
    } catch {
      if (!disposed) {
        callbacks.onRender3dState(false);
      }
    }
  }

  async function startPhysics(): Promise<void> {
    rig.world.style.transform = "none";
    try {
      const { createPogoSimulation } = await import("../../lib/pogo/simulate");
      const sim = await createPogoSimulation({
        goalZone: GOAL_ZONE,
        spawn: SPAWN,
        stageBounds: STAGE_BOUNDS,
        terrain: STAGE_TERRAINS,
      });
      if (disposed) {
        sim.destroy();
        return;
      }
      simulation = sim;
      sim.setTune(callbacks.getTuneOverrides());
      const initSnapshot = sim.step(0, callbacks.getInput());
      lastSnapshot = initSnapshot;
      callbacks.onReady(sim, sim.getTerrainPolylines(), initSnapshot);
      const tick = (timestamp: number): void => {
        if (disposed) {
          return;
        }
        const dtMs = lastTimestamp === 0 ? 0 : timestamp - lastTimestamp;
        lastTimestamp = timestamp;
        const clampedDtMs = Math.min(MAX_FRAME_DT_MS, Math.max(0, dtMs));
        const snapshot = sim.step(dtMs, callbacks.getInput());
        lastSnapshot = snapshot;
        callbacks.onFrame(snapshot, clampedDtMs);
        applyTransforms(
          camera,
          callbacks.getPressedKeys(),
          snapshot,
          clampedDtMs / 1000,
        );
        if (renderer3d && !renderer3d.isLost()) {
          renderer3d.renderSnapshot(snapshot, clampedDtMs);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      if (!disposed) {
        callbacks.onLoadFailed();
      }
    }
  }

  void start3d();
  void startPhysics();

  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    viewportMetrics.dispose();
    renderer3d?.destroy();
    renderer3d = null;
    simulation?.destroy();
    simulation = null;
  };
}
