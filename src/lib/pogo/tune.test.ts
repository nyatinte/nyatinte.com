import { describe, expect, it } from "vite-plus/test";
import {
  CHARGE_FULL_MS,
  MAX_COMPRESSION_PX,
  ROTATION_MAX_DEG_PER_SEC,
  UNCHARGED_COMPRESSION_PX,
} from "./constants";
import {
  defaultTunables,
  mergeTune,
  patchTuneOverrides,
  POGO_TUNE_FIELDS,
  type PogoTunables,
} from "./tune";

describe("mergeTune", () => {
  it("returns constants-module defaults when given no overrides", () => {
    const merged = mergeTune();
    expect(merged).toEqual(defaultTunables());
    expect(merged.chargeFullMs).toBe(CHARGE_FULL_MS);
    expect(merged.unchargedCompressionPx).toBe(UNCHARGED_COMPRESSION_PX);
  });

  it("overrides only the provided keys and rereads defaults each call", () => {
    const first = mergeTune({ chargeFullMs: 90, rotationMaxDegPerSec: 240 });
    expect(first.chargeFullMs).toBe(90);
    expect(first.rotationMaxDegPerSec).toBe(240);
    expect(first.unchargedCompressionPx).toBe(UNCHARGED_COMPRESSION_PX);
    expect(mergeTune({ chargeFullMs: 20 }).rotationMaxDegPerSec).toBe(
      ROTATION_MAX_DEG_PER_SEC,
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

  it("exposes every tunable constant within slider bounds and omits inertia fields", () => {
    const defaults = defaultTunables();
    const keys = Object.keys(defaults) as Array<keyof PogoTunables>;
    expect(POGO_TUNE_FIELDS.map((field) => field.key).sort()).toEqual(
      [...keys].sort(),
    );
    expect(keys).not.toContain("rotationRampSec");
    expect(keys).not.toContain("rotationReleaseDecelDegPerSec2");
    for (const field of POGO_TUNE_FIELDS) {
      const value = defaults[field.key];
      expect(value, field.key).toBeGreaterThanOrEqual(field.min);
      expect(value, field.key).toBeLessThanOrEqual(field.max);
    }
  });

  it("adds only the changed key to the overrides object", () => {
    const once = patchTuneOverrides({}, "chargeFullMs", 90);
    expect(once).toEqual({ chargeFullMs: 90 });
    expect(Object.keys(once)).toEqual(["chargeFullMs"]);
    const twice = patchTuneOverrides(once, "rotationMaxDegPerSec", 240);
    expect(twice).toEqual({ chargeFullMs: 90, rotationMaxDegPerSec: 240 });
    expect(mergeTune(twice).unchargedCompressionPx).toBe(
      UNCHARGED_COMPRESSION_PX,
    );
  });
});
