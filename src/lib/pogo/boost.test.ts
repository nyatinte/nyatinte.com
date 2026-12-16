import { describe, expect, it } from "vite-plus/test";
import {
  accumulateAirborneRotation,
  cancelBoost,
  consumeBoostOnLaunch,
  createBoostState,
  handleContactBoost,
} from "./boost";
import { BOOST_ROTATION_DEGREES } from "./constants";

describe("R2 ブースト発動角 回転の蓄積", () => {
  it("R2 ブースト発動角 285度未満では発動しない", () => {
    const state = accumulateAirborneRotation(
      createBoostState(),
      BOOST_ROTATION_DEGREES - 1,
    );
    expect(state.ready).toBe(false);
  });

  it("R2 ブースト発動角 時計回り285度で発動する", () => {
    const step1 = accumulateAirborneRotation(createBoostState(), 140);
    const step2 = accumulateAirborneRotation(step1, 145);
    expect(step2.ready).toBe(true);
  });

  it("R2 ブースト発動角 反時計回り285度で発動する", () => {
    const state = accumulateAirborneRotation(
      createBoostState(),
      -BOOST_ROTATION_DEGREES,
    );
    expect(state.ready).toBe(true);
  });

  it("R2 ブースト発動角 往復回転で正味285度に届かなければ発動しない", () => {
    let state = createBoostState();
    state = accumulateAirborneRotation(state, 180);
    state = accumulateAirborneRotation(state, -180);
    state = accumulateAirborneRotation(state, 180);
    expect(state.ready).toBe(false);
  });

  it("R2 ブースト発動角 285度超過や小さな逆回転でも発動状態を保つ", () => {
    let state = accumulateAirborneRotation(createBoostState(), 290);
    expect(state.ready).toBe(true);

    state = accumulateAirborneRotation(state, -40);
    expect(state.ready).toBe(true);

    state = accumulateAirborneRotation(state, 720);
    expect(state.ready).toBe(true);
  });
});

describe("R2 ブースト発動角 解除と消費", () => {
  it("R2 ブースト発動角 ジャンプ保持中でも先端以外の接触で解除する", () => {
    const armed = accumulateAirborneRotation(
      createBoostState(),
      BOOST_ROTATION_DEGREES,
    );
    const afterBodyHit = handleContactBoost(armed, {
      isTipContact: false,
      jumpHeld: true,
    });
    expect(afterBodyHit.ready).toBe(false);
    expect(afterBodyHit.accumulatedDeg).toBe(0);
  });

  it("R2 ブースト発動角 先端接地中にジャンプを離すと解除され再押しでも戻らない", () => {
    const armed = accumulateAirborneRotation(
      createBoostState(),
      BOOST_ROTATION_DEGREES,
    );
    const released = handleContactBoost(armed, {
      isTipContact: true,
      jumpHeld: false,
    });
    expect(released.ready).toBe(false);

    const repressed = handleContactBoost(released, {
      isTipContact: true,
      jumpHeld: true,
    });
    expect(repressed.ready).toBe(false);
  });

  it("R2 ブースト発動角 先端接地中もジャンプを保持すれば発動状態を保つ", () => {
    const armed = accumulateAirborneRotation(
      createBoostState(),
      BOOST_ROTATION_DEGREES,
    );
    const held = handleContactBoost(armed, {
      isTipContact: true,
      jumpHeld: true,
    });
    expect(held.ready).toBe(true);
    expect(held.accumulatedDeg).toBe(0);
  });

  it("R2 ブースト発動角 ジャンプ保持の離陸で消費して状態を戻す", () => {
    const armed = accumulateAirborneRotation(
      createBoostState(),
      BOOST_ROTATION_DEGREES,
    );
    const { boosted, nextState } = consumeBoostOnLaunch(armed, true);
    expect(boosted).toBe(true);
    expect(nextState).toEqual({ accumulatedDeg: 285, ready: false });
  });

  it("R2 ブースト発動角 ジャンプを離した離陸では発動しない", () => {
    const armed = accumulateAirborneRotation(
      createBoostState(),
      BOOST_ROTATION_DEGREES,
    );
    const { boosted, nextState } = consumeBoostOnLaunch(armed, false);
    expect(boosted).toBe(false);
    expect(nextState).toEqual({ accumulatedDeg: 0, ready: false });
  });

  it("R2 ブースト発動角 解除で未発動状態に戻す", () => {
    expect(cancelBoost()).toEqual({ accumulatedDeg: 0, ready: false });
  });
});
