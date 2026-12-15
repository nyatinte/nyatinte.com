import { describe, expect, it } from "vite-plus/test";
import {
  BOOST_COMPRESSION_PX,
  CHARGED_COMPRESSION_PX,
  CHARGE_FULL_MS,
  GROUND_CONTACT_BASE_MS,
  GROUND_CONTACT_HOLD_EXTENSION_MS,
  GROUND_CONTACT_MAX_MS,
  JUMP_PRE_LANDING_BUFFER_MS,
  MAX_COMPRESSION_PX,
  UNCHARGED_COMPRESSION_PX,
} from "./constants";
import {
  computeChargeLevel,
  computeCompressionPx,
  computeContactChargeMs,
  computeContactDurationMs,
} from "./charge";
import { mergeTune } from "./tune";

describe("R5 接地圧縮フェーズ", () => {
  it("R5 接地圧縮フェーズ 無保持の平地は基準300ms", () => {
    expect(computeContactDurationMs(0, false)).toBe(GROUND_CONTACT_BASE_MS);
  });

  it("R5 接地圧縮フェーズ 保持した平地は480ms", () => {
    expect(computeContactDurationMs(0, true)).toBe(
      GROUND_CONTACT_BASE_MS + GROUND_CONTACT_HOLD_EXTENSION_MS,
    );
    expect(computeContactDurationMs(0, true)).toBe(480);
  });

  it("R5 接地圧縮フェーズ 深い落下ほど長く上限600msで切る", () => {
    expect(computeContactDurationMs(800, true)).toBeGreaterThan(
      computeContactDurationMs(200, true),
    );
    expect(computeContactDurationMs(100_000, true)).toBe(GROUND_CONTACT_MAX_MS);
    expect(GROUND_CONTACT_MAX_MS).toBe(600);
  });
});

describe("R5 接地圧縮フェーズ computeContactChargeMs", () => {
  const contactStart = 1000;

  it("R5 接地圧縮フェーズ credits a press that started before contact and is still held", () => {
    expect(
      computeContactChargeMs(
        {
          held: true,
          pressStartedAtMs: contactStart - 60,
          releasedAtMs: null,
        },
        contactStart,
      ),
    ).toBe(60);
  });

  it("R5 接地圧縮フェーズ keeps a press released inside the pre-landing buffer", () => {
    expect(
      computeContactChargeMs(
        {
          held: false,
          pressStartedAtMs: contactStart - 100,
          releasedAtMs: contactStart - 40,
        },
        contactStart,
      ),
    ).toBe(60);
  });

  it("R5 接地圧縮フェーズ ignores a press released before the buffer window", () => {
    expect(
      computeContactChargeMs(
        {
          held: false,
          pressStartedAtMs: contactStart - 400,
          releasedAtMs: contactStart - JUMP_PRE_LANDING_BUFFER_MS - 1,
        },
        contactStart,
      ),
    ).toBe(0);
  });

  it("R5 接地圧縮フェーズ returns nothing when the jump was never pressed", () => {
    expect(
      computeContactChargeMs(
        { held: false, pressStartedAtMs: null, releasedAtMs: null },
        contactStart,
      ),
    ).toBe(0);
  });
});

describe("R5 接地圧縮フェーズ charge level", () => {
  it("R5 接地圧縮フェーズ fills over CHARGE_FULL_MS and clamps", () => {
    expect(computeChargeLevel(0)).toBe(0);
    expect(computeChargeLevel(CHARGE_FULL_MS / 2)).toBeCloseTo(0.5, 9);
    expect(computeChargeLevel(CHARGE_FULL_MS * 2)).toBe(1);
    expect(computeChargeLevel(-10)).toBe(0);
  });

  it("R5 接地圧縮フェーズ moves the compression from the auto-bounce to the charged target", () => {
    expect(computeCompressionPx(0, false)).toBe(UNCHARGED_COMPRESSION_PX);
    expect(computeCompressionPx(1, false)).toBe(CHARGED_COMPRESSION_PX);
    expect(computeCompressionPx(0.5, false)).toBeCloseTo(
      (UNCHARGED_COMPRESSION_PX + CHARGED_COMPRESSION_PX) / 2,
      9,
    );
    expect(computeCompressionPx(0, true)).toBe(BOOST_COMPRESSION_PX);
  });

  it("R5 接地圧縮フェーズ clamps tuned compression at the safe joint limit", () => {
    const tune = mergeTune({
      boostCompressionPx: 1000,
      chargedCompressionPx: 1000,
      unchargedCompressionPx: 1000,
    });
    expect(computeCompressionPx(1, false, tune)).toBe(MAX_COMPRESSION_PX);
    expect(computeCompressionPx(1, true, tune)).toBe(MAX_COMPRESSION_PX);
  });
});
