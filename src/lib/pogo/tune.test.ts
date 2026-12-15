import { describe, expect, it } from "vite-plus/test";
import {
  CHARGE_FULL_MS,
  MAX_COMPRESSION_PX,
  OUCH_RECOIL_SPEED_M_PER_SEC,
  UNCHARGED_COMPRESSION_PX,
} from "./constants";
import {
  defaultTunables,
  mergeTune,
  patchTuneOverrides,
  POGO_TUNE_FIELDS,
} from "./tune";

describe("mergeTune", () => {
  it("returns constants-module defaults when given no overrides", () => {
    const merged = mergeTune();
    expect(merged).toEqual(defaultTunables());
    expect(merged.chargeFullMs).toBe(CHARGE_FULL_MS);
    expect(merged.unchargedCompressionPx).toBe(UNCHARGED_COMPRESSION_PX);
    expect(merged.ouchRecoilSpeedMPerSec).toBe(OUCH_RECOIL_SPEED_M_PER_SEC);
  });

  it("overrides only the provided keys and rereads defaults each call", () => {
    const first = mergeTune({ chargeFullMs: 90, ouchRecoilSpeedMPerSec: 0.8 });
    expect(first.chargeFullMs).toBe(90);
    expect(first.ouchRecoilSpeedMPerSec).toBe(0.8);
    expect(first.unchargedCompressionPx).toBe(UNCHARGED_COMPRESSION_PX);
    expect(mergeTune({ chargeFullMs: 20 }).ouchRecoilSpeedMPerSec).toBe(
      OUCH_RECOIL_SPEED_M_PER_SEC,
    );
    expect(mergeTune({}).chargeFullMs).toBe(CHARGE_FULL_MS);
  });
});

describe("patchTuneOverrides", () => {
  it("caps compression sliders at the safe joint limit", () => {
    for (const key of [
      "unchargedCompressionPx",
      "chargedCompressionPx",
      "boostCompressionPx",
    ] as const) {
      const field = POGO_TUNE_FIELDS.find((entry) => entry.key === key);
      expect(field?.max).toBeLessThanOrEqual(MAX_COMPRESSION_PX);
    }
  });
  it("adds only the changed key to the overrides object", () => {
    const once = patchTuneOverrides({}, "chargeFullMs", 90);
    expect(once).toEqual({ chargeFullMs: 90 });
    expect(Object.keys(once)).toEqual(["chargeFullMs"]);
    const twice = patchTuneOverrides(once, "ouchRecoilSpeedMPerSec", 0.8);
    expect(twice).toEqual({ chargeFullMs: 90, ouchRecoilSpeedMPerSec: 0.8 });
    expect(mergeTune(twice).unchargedCompressionPx).toBe(
      UNCHARGED_COMPRESSION_PX,
    );
  });
});
