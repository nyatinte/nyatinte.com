import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { START_PAD_Y } from "../../routes/pogo/stage-layout";
import {
  COARSE_POINTER_BOTTOM_GUTTER_PX,
  createCameraState,
  updateCamera,
} from "./camera";
import {
  BODY_TO_TIP_PX,
  CAMERA_ZOOM,
  MODEL_CANVAS_SIZE_PX,
  PLAYER_HEIGHT,
  TIP_RADIUS,
} from "./constants";
import { parseGlb } from "./glb-parser";
import { projectModelPointToStage } from "./model-transform";

const START_BODY_Y = START_PAD_Y - TIP_RADIUS - BODY_TO_TIP_PX;
const MIN_HEADROOM_RATIO = 0.4;

function startBodyScreenY(
  viewportHeight: number,
  coarsePointer: boolean,
): number {
  const camera = createCameraState({ x: 300, y: START_BODY_Y });
  const view = updateCamera(camera, {
    coarsePointer,
    dtSec: 0,
    panDirectionX: 0,
    panDirectionY: 0,
    resetCount: 0,
    targetX: 300,
    targetY: START_BODY_Y,
    viewportHeight,
    viewportWidth: 390,
  });
  return view.offsetY + START_BODY_Y * view.zoom;
}

describe("coarse pointer camera framing", () => {
  it("uses a modest bottom inset instead of the old overflow gutter", () => {
    expect(COARSE_POINTER_BOTTOM_GUTTER_PX).toBeGreaterThanOrEqual(16);
    expect(COARSE_POINTER_BOTTOM_GUTTER_PX).toBeLessThanOrEqual(32);
  });

  it.each([250, 320])(
    "keeps the start body framed with jump headroom in a %ipx coarse-pointer viewport",
    (viewportHeight) => {
      const screenY = startBodyScreenY(viewportHeight, true);
      expect(screenY).toBeGreaterThan(0);
      expect(screenY).toBeLessThan(viewportHeight - 8);
      expect(screenY).toBeGreaterThanOrEqual(
        viewportHeight * MIN_HEADROOM_RATIO,
      );
      expect(screenY).toBeLessThanOrEqual(viewportHeight / 2);
    },
  );

  it("shifts the start body up by half the coarse-pointer gutter on iPhone 14", () => {
    const viewportHeight = 250;
    const finePointerScreenY = startBodyScreenY(viewportHeight, false);
    const coarsePointerScreenY = startBodyScreenY(viewportHeight, true);
    expect(finePointerScreenY - coarsePointerScreenY).toBe(
      COARSE_POINTER_BOTTOM_GUTTER_PX / 2,
    );
  });
});

describe("default camera framing ratio", () => {
  const model = parseGlb(
    readFileSync(
      new URL("../../../static/pogo/pogo-model.glb", import.meta.url),
    ),
  );

  it("frames the character at 1/10 or less of visible desktop viewport height", () => {
    const pose = {
      angleRad: 0,
      boostReady: false,
      compressionRatio: 0,
      ouch: false,
      tipX: 300,
      tipY: START_PAD_Y - TIP_RADIUS,
    };
    const canvasHalfPx = MODEL_CANVAS_SIZE_PX / 2;
    let totalMinY = Infinity;
    let totalMaxY = -Infinity;
    for (const node of model.nodes) {
      for (const prim of node.primitives) {
        const pos = prim.positions;
        for (let i = 0; i < pos.length; i += 3) {
          const [, sy] = projectModelPointToStage(
            model,
            [pos[i], pos[i + 1], pos[i + 2]],
            node.role,
            node.offset,
            pose,
            canvasHalfPx,
          );
          totalMinY = Math.min(totalMinY, sy);
          totalMaxY = Math.max(totalMaxY, sy);
        }
      }
    }
    const renderedTotalHeight = totalMaxY - totalMinY;
    const collisionTotalHeight =
      BODY_TO_TIP_PX + PLAYER_HEIGHT / 2 + TIP_RADIUS;

    for (const viewportHeight of [620, 518]) {
      const camera = createCameraState({ x: 300, y: START_BODY_Y });
      const view = updateCamera(camera, {
        coarsePointer: false,
        dtSec: 0,
        panDirectionX: 0,
        panDirectionY: 0,
        resetCount: 0,
        targetX: 300,
        targetY: START_BODY_Y,
        viewportHeight,
        viewportWidth: 1120,
      });
      expect(view.zoom).toBe(CAMERA_ZOOM);
      expect(view.zoom).toBeLessThan(1);
      const visibleWorldHeight = viewportHeight / view.zoom;
      expect(renderedTotalHeight / visibleWorldHeight).toBeLessThanOrEqual(
        1 / 10,
      );
      if (viewportHeight === 620) {
        expect(collisionTotalHeight / visibleWorldHeight).toBeLessThanOrEqual(
          1 / 10,
        );
        expect(
          Math.abs(startBodyScreenY(viewportHeight, false) - 310),
        ).toBeLessThanOrEqual(1);
      }
    }
  });
});
