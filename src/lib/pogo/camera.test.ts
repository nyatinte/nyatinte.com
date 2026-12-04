import { describe, expect, it } from "vite-plus/test";
import { START_PAD_Y } from "../../routes/pogo/stage-layout";
import {
  COARSE_POINTER_BOTTOM_GUTTER_PX,
  createCameraState,
  updateCamera,
} from "./camera";
import { BODY_TO_TIP_PX, TIP_RADIUS } from "./constants";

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
  return view.offsetY + START_BODY_Y;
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
