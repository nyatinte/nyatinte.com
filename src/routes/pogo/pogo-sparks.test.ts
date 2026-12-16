import { render } from "svelte/server";
import { describe, expect, it } from "vite-plus/test";
import {
  accumulateAirborneRotation,
  cancelBoost,
  consumeBoostOnLaunch,
  createBoostState,
} from "../../lib/pogo/boost";
import { BOOST_ROTATION_DEGREES } from "../../lib/pogo/constants";
import PogoSparks from "./pogo-sparks.svelte";

const sparkPattern = /class="pogo-spark"/gu;

function renderSparks(active: boolean): string {
  return render(PogoSparks, { props: { active } }).body;
}

describe("S4 ブースト火花", () => {
  it("S4 ブースト火花 boostReady のときだけ火花を描画する", () => {
    const active = renderSparks(true);
    expect(active).toContain('data-active="true"');
    expect(active.match(sparkPattern)?.length).toBeGreaterThan(0);
    const inactive = renderSparks(false);
    expect(inactive).toContain('data-active="false"');
    expect(inactive).not.toContain('class="pogo-spark"');
  });

  it("S4 ブースト火花 ブースト消費とボンクで即座に消える", () => {
    const armed = accumulateAirborneRotation(
      createBoostState(),
      BOOST_ROTATION_DEGREES,
    );
    expect(renderSparks(armed.ready)).toContain('data-active="true"');
    const launched = consumeBoostOnLaunch(armed, true);
    expect(renderSparks(launched.nextState.ready)).not.toContain(
      'class="pogo-spark"',
    );
    expect(renderSparks(cancelBoost().ready)).not.toContain(
      'class="pogo-spark"',
    );
  });
});
