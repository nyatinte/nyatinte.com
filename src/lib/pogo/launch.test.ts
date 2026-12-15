import { describe, expect, it } from "vite-plus/test";
import {
  BOOST_APEX_PX,
  CHARGED_APEX_PX,
  LAUNCH_NORMAL_WEIGHT,
  LAUNCH_STICK_WEIGHT,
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

describe("R1 射出角", () => {
  const UP = { x: 0, y: 1 };
  const STICK_AXIS = { x: 0, y: 1 };

  it("R1 射出角 平地で傾けた機体軸を法線側へ寄せる", () => {
    const tilted = { x: 0.6, y: 0.8 };
    const direction = computeLaunchDirection(tilted, UP);
    const raw = {
      x: LAUNCH_STICK_WEIGHT * tilted.x + LAUNCH_NORMAL_WEIGHT * UP.x,
      y: LAUNCH_STICK_WEIGHT * tilted.y + LAUNCH_NORMAL_WEIGHT * UP.y,
    };
    const length = Math.hypot(raw.x, raw.y);
    expect(direction.x).toBeCloseTo(raw.x / length, 9);
    expect(direction.y).toBeCloseTo(raw.y / length, 9);
    expect(direction.x).toBeLessThan(tilted.x);
  });

  it("R1 射出角 45度斜面で垂直の機体軸が8.0度押される", () => {
    const slopeNormal = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
    const direction = computeLaunchDirection(STICK_AXIS, slopeNormal);
    const pushedDeg =
      (Math.atan2(direction.x, direction.y) * 180) / Math.PI;
    const formulaDeg =
      (Math.atan(
        (LAUNCH_NORMAL_WEIGHT * Math.SQRT1_2) /
          (LAUNCH_STICK_WEIGHT + LAUNCH_NORMAL_WEIGHT * Math.SQRT1_2),
      ) *
        180) /
      Math.PI;
    expect(pushedDeg).toBeCloseTo(formulaDeg, 6);
    expect(pushedDeg).toBeCloseTo(8.0, 0);
    expect(Math.abs(pushedDeg - 8.0)).toBeLessThan(0.05);
    expect(direction.x).toBeGreaterThan(0);
    expect(Math.hypot(direction.x, direction.y)).toBeCloseTo(1, 9);
  });

  it("R1 射出角 壁と天井にも同じ合成式を使う", () => {
    const wallNormal = { x: 1, y: 0 };
    const ceilingNormal = { x: 0, y: -1 };
    const wall = computeLaunchDirection(STICK_AXIS, wallNormal);
    const wallRaw = {
      x: LAUNCH_STICK_WEIGHT * STICK_AXIS.x + LAUNCH_NORMAL_WEIGHT,
      y: LAUNCH_STICK_WEIGHT * STICK_AXIS.y,
    };
    const wallLength = Math.hypot(wallRaw.x, wallRaw.y);
    expect(wall.x).toBeCloseTo(wallRaw.x / wallLength, 9);
    expect(wall.y).toBeCloseTo(wallRaw.y / wallLength, 9);

    const tilted = { x: 0.6, y: 0.8 };
    const ceiling = computeLaunchDirection(tilted, ceilingNormal);
    const ceilingRaw = {
      x: LAUNCH_STICK_WEIGHT * tilted.x,
      y: LAUNCH_STICK_WEIGHT * tilted.y - LAUNCH_NORMAL_WEIGHT,
    };
    const ceilingLength = Math.hypot(ceilingRaw.x, ceilingRaw.y);
    expect(ceiling.x).toBeCloseTo(ceilingRaw.x / ceilingLength, 9);
    expect(ceiling.y).toBeCloseTo(ceilingRaw.y / ceilingLength, 9);
    expect(ceiling.y).toBeLessThan(tilted.y);
  });

  it("R1 射出角 平地で真上なら機体軸のまま", () => {
    const direction = computeLaunchDirection(STICK_AXIS, UP);
    expect(direction.x).toBeCloseTo(0, 9);
    expect(direction.y).toBeCloseTo(1, 9);
  });
});
