import { describe, expect, it } from "vite-plus/test";
import {
  BOOST_APEX_PX,
  CHARGED_APEX_PX,
  SLOPE_NORMAL_PUSH_WEIGHT,
  UNCHARGED_APEX_PX,
} from "./constants";
import {
  apexSpeedPxPerSec,
  computeLaunchDirection,
  computeLaunchSpeedPxPerSec,
} from "./launch";
import { mergeTune } from "./tune";

const IDLE_SPEED = apexSpeedPxPerSec(UNCHARGED_APEX_PX);
const CHARGED_SPEED = apexSpeedPxPerSec(CHARGED_APEX_PX);
const BOOST_SPEED = apexSpeedPxPerSec(BOOST_APEX_PX);

describe("computeLaunchSpeedPxPerSec", () => {
  it("uses the uncharged apex as the floor for idle and smaller impacts", () => {
    for (const impactSpeedPxPerSec of [0, IDLE_SPEED / 2, IDLE_SPEED]) {
      expect(
        computeLaunchSpeedPxPerSec({
          boosted: false,
          chargeLevel: 0,
          impactSpeedPxPerSec,
        }),
      ).toBeCloseTo(IDLE_SPEED, 9);
    }
  });

  it("raises the floor with charge and more with boost", () => {
    expect(
      computeLaunchSpeedPxPerSec({
        boosted: false,
        chargeLevel: 0,
        impactSpeedPxPerSec: 0,
      }),
    ).toBeCloseTo(IDLE_SPEED, 9);
    expect(
      computeLaunchSpeedPxPerSec({
        boosted: false,
        chargeLevel: 0.5,
        impactSpeedPxPerSec: 0,
      }),
    ).toBeGreaterThan(IDLE_SPEED);
    expect(
      computeLaunchSpeedPxPerSec({
        boosted: false,
        chargeLevel: 1,
        impactSpeedPxPerSec: 0,
      }),
    ).toBeCloseTo(CHARGED_SPEED, 9);
    expect(
      computeLaunchSpeedPxPerSec({
        boosted: true,
        chargeLevel: 1,
        impactSpeedPxPerSec: 0,
      }),
    ).toBeCloseTo(BOOST_SPEED, 9);
  });

  it("adds a diminishing surplus for impacts above the hop floor", () => {
    const near = computeLaunchSpeedPxPerSec({
      boosted: false,
      chargeLevel: 0,
      impactSpeedPxPerSec: IDLE_SPEED * 1.5,
    });
    const far = computeLaunchSpeedPxPerSec({
      boosted: false,
      chargeLevel: 0,
      impactSpeedPxPerSec: IDLE_SPEED * 3,
    });
    expect(near).toBeGreaterThan(IDLE_SPEED);
    expect(near).toBeLessThan(IDLE_SPEED * 1.5);
    expect(far).toBeGreaterThan(near);
    expect(far).toBeLessThan(IDLE_SPEED * 3);
  });

  it("decays a large impact back toward the floor on later hops", () => {
    let speed = computeLaunchSpeedPxPerSec({
      boosted: false,
      chargeLevel: 0,
      impactSpeedPxPerSec: IDLE_SPEED * 4,
    });
    for (let hop = 0; hop < 16; hop += 1) {
      const next = computeLaunchSpeedPxPerSec({
        boosted: false,
        chargeLevel: 0,
        impactSpeedPxPerSec: speed,
      });
      expect(next).toBeLessThan(speed);
      expect(next).toBeGreaterThan(IDLE_SPEED);
      speed = next;
    }
    expect(speed).toBeLessThan(IDLE_SPEED * 1.02);
  });

  it("keeps charged hops stable instead of compounding the surplus", () => {
    const speed = computeLaunchSpeedPxPerSec({
      boosted: false,
      chargeLevel: 1,
      impactSpeedPxPerSec: CHARGED_SPEED,
    });
    expect(speed).toBeCloseTo(CHARGED_SPEED, 9);
  });

  it("disables the impact surplus when its gain is zero", () => {
    const tune = mergeTune({ impactSurplusGain: 0 });
    expect(
      computeLaunchSpeedPxPerSec(
        {
          boosted: false,
          chargeLevel: 0,
          impactSpeedPxPerSec: IDLE_SPEED * 4,
        },
        tune,
      ),
    ).toBeCloseTo(IDLE_SPEED, 9);
  });
});

describe("computeLaunchDirection", () => {
  const UP = { x: 0, y: 1 };
  const STICK_AXIS = { x: 0, y: 1 };

  it("leaves the stick axis unchanged on flat ground", () => {
    const direction = computeLaunchDirection(
      STICK_AXIS,
      UP,
      SLOPE_NORMAL_PUSH_WEIGHT,
    );
    expect(direction).toBe(STICK_AXIS);

    const tilted = { x: 0.6, y: 0.8 };
    expect(computeLaunchDirection(tilted, UP, SLOPE_NORMAL_PUSH_WEIGHT)).toBe(
      tilted,
    );
  });

  it("pushes the launch direction toward the normal side on a 45 degree slope", () => {
    const slopeNormal = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
    const direction = computeLaunchDirection(
      STICK_AXIS,
      slopeNormal,
      SLOPE_NORMAL_PUSH_WEIGHT,
    );
    const stickAlongNormal =
      STICK_AXIS.x * slopeNormal.x + STICK_AXIS.y * slopeNormal.y;
    const launchAlongNormal =
      direction.x * slopeNormal.x + direction.y * slopeNormal.y;
    expect(launchAlongNormal).toBeGreaterThan(stickAlongNormal);
    expect(direction.x).toBeGreaterThan(0);
    expect(Math.hypot(direction.x, direction.y)).toBeCloseTo(1, 9);
  });

  it("keeps the stick axis when the weight is zero", () => {
    const slopeNormal = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
    expect(computeLaunchDirection(STICK_AXIS, slopeNormal, 0)).toBe(STICK_AXIS);
  });
});
