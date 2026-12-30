import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 26, 23, 59, 0));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

test("updates the current time when the local day changes", async () => {
  vi.stubGlobal("document", {
    addEventListener: vi.fn(),
    hidden: false,
    removeEventListener: vi.fn(),
  });
  const { localNow, subscribeToLocalClock } =
    await import("./local-clock.svelte");

  expect(localNow()).toBeNull();
  const unsubscribe = subscribeToLocalClock();
  expect(localNow()?.getDate()).toBe(26);

  vi.advanceTimersByTime(60_000);
  expect(localNow()?.getDate()).toBe(27);

  unsubscribe();
});

test("refreshes the current time when the document becomes visible", async () => {
  let visibilityListener: (() => void) | undefined;
  vi.stubGlobal("document", {
    addEventListener: (type: string, listener: () => void) => {
      if (type === "visibilitychange") {
        visibilityListener = listener;
      }
    },
    hidden: false,
    removeEventListener: vi.fn(),
  });
  const { localNow, subscribeToLocalClock } =
    await import("./local-clock.svelte");

  const unsubscribe = subscribeToLocalClock();
  vi.setSystemTime(new Date(2026, 11, 27, 0, 1, 0));
  expect(localNow()?.getDate()).toBe(26);

  visibilityListener?.();
  expect(localNow()?.getDate()).toBe(27);

  unsubscribe();
});
