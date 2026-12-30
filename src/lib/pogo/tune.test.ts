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
} from "./tune";

describe("mergeTune", () => {
  it("上書きなしでは定数モジュールの既定値を返す", () => {
    const merged = mergeTune();
    expect(merged).toEqual(defaultTunables());
    expect(merged.chargeFullMs).toBe(CHARGE_FULL_MS);
    expect(merged.unchargedCompressionPx).toBe(UNCHARGED_COMPRESSION_PX);
  });

  it("指定したキーだけを上書きし呼び出しごとに既定値を読み直す", () => {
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
  it("圧縮スライダーを安全な関節の上限で制限する", () => {
    for (const key of [
      "unchargedCompressionPx",
      "chargedCompressionPx",
      "boostCompressionPx",
    ] as const) {
      const field = POGO_TUNE_FIELDS.find((entry) => entry.key === key);
      expect(field?.max).toBeLessThanOrEqual(MAX_COMPRESSION_PX);
    }
  });

  it("変更したキーだけを上書きオブジェクトに加える", () => {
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
