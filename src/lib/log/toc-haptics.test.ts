import { afterEach, expect, test, vi } from "vite-plus/test";
import { pulseHaptic } from "./toc-haptics";

afterEach(() => vi.unstubAllGlobals());

test("navigator.vibrate が例外を投げても pulseHaptic は例外を伝播しない", () => {
  const vibrate = vi.fn(() => {
    throw new Error("vibration blocked");
  });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("navigator", { vibrate });

  expect(() => pulseHaptic()).not.toThrow();
  expect(vibrate).toHaveBeenCalledTimes(1);
});

test("navigator.vibrate が使えるときは 10ms 振動させる", () => {
  const vibrate = vi.fn();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("navigator", { vibrate });

  pulseHaptic();

  expect(vibrate).toHaveBeenCalledWith(10);
});

test("navigator.vibrate が使えないときは何もしない", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("navigator", {});

  expect(() => pulseHaptic()).not.toThrow();
});

test("reduce motion では振動させない", () => {
  const vibrate = vi.fn();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal("navigator", { vibrate });

  pulseHaptic();

  expect(vibrate).not.toHaveBeenCalled();
});
