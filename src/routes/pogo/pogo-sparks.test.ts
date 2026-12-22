import { render } from "svelte/server";
import { describe, expect, it } from "vite-plus/test";
import {
  accumulateAirborneRotation,
  cancelBoost,
  consumeBoostOnLaunch,
  createBoostState,
} from "../../lib/pogo/boost";
import {
  BOOST_BURST_DURATION_MS,
  BOOST_BURST_PARTICLE_COUNT,
  BOOST_ROTATION_DEGREES,
} from "../../lib/pogo/constants";
import { createBoostBurstState, stepBoostBurst } from "./pogo-burst";
import PogoSparks from "./pogo-sparks.svelte";

const sparkPattern = /class="pogo-spark"/gu;
const burstSparkPattern = /class="pogo-burst-spark"/gu;

function renderSparks(
  active: boolean,
  burstActive = false,
  burstId = 0,
): string {
  return render(PogoSparks, { props: { active, burstActive, burstId } }).body;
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

  it("S4 ブースト火花 チャージ待機中は連続火花を保ちバーストは出さない", () => {
    const burst = stepBoostBurst(createBoostBurstState(), 0, 16);
    expect(burst.active).toBe(false);
    const html = renderSparks(true, burst.active, burst.burstId);
    expect(html).toContain('data-active="true"');
    expect(html).toContain('data-burst-active="false"');
    expect(html.match(sparkPattern)?.length).toBe(8);
    expect(html.match(burstSparkPattern)).toBeNull();
  });

  it("S4 ブースト火花 ブースト離陸時に1回だけバースト火花を出し期限で消える", () => {
    let burst = createBoostBurstState(0);
    burst = stepBoostBurst(burst, 1, 16);
    expect(burst.active).toBe(true);
    expect(burst.burstId).toBe(1);

    const activeHtml = renderSparks(false, burst.active, burst.burstId);
    expect(activeHtml).toContain('data-active="false"');
    expect(activeHtml).toContain('data-burst-active="true"');
    expect(activeHtml.match(sparkPattern)).toBeNull();
    expect(activeHtml.match(burstSparkPattern)?.length).toBe(
      BOOST_BURST_PARTICLE_COUNT,
    );

    burst = stepBoostBurst(burst, 1, BOOST_BURST_DURATION_MS / 2);
    expect(burst.active).toBe(true);

    burst = stepBoostBurst(burst, 1, BOOST_BURST_DURATION_MS);
    expect(burst.active).toBe(false);
    const expiredHtml = renderSparks(false, burst.active, burst.burstId);
    expect(expiredHtml).toContain('data-burst-active="false"');
    expect(expiredHtml.match(burstSparkPattern)).toBeNull();

    burst = stepBoostBurst(burst, 1, 16);
    expect(burst.active).toBe(false);

    burst = stepBoostBurst(burst, 2, 16);
    expect(burst.active).toBe(true);
    expect(burst.burstId).toBe(2);
  });
});
