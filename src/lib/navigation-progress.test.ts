import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import {
  createNavigationProgressVisibility,
  navigationProgressDelay,
  shouldShowNavigationProgress,
} from "./navigation-progress";

function location(url: string | null) {
  return url === null ? null : { url: new URL(url, "https://nyatinte.com") };
}

function navigation(from: string | null, to: string | null) {
  return { from: location(from), to: location(to) };
}

describe("shouldShowNavigationProgress", () => {
  it("qualifies cross-path navigations", () => {
    for (const [from, to] of [
      ["/", "/log"],
      ["/log", "/log/slug"],
      [null, "/log"],
    ] as const) {
      expect(shouldShowNavigationProgress(navigation(from, to))).toBe(true);
    }
  });

  it("does not qualify same-path or absent navigations", () => {
    for (const [from, to] of [
      ["/log", "/log?q=a"],
      ["/log?q=a", "/log?q=ab"],
      ["/log?q=a", "/log"],
      ["/log", "/log"],
      ["/log", null],
    ] as const) {
      expect(shouldShowNavigationProgress(navigation(from, to))).toBe(false);
    }
  });
});

describe("createNavigationProgressVisibility", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows at the delay while navigation stays pending", () => {
    const setVisible = vi.fn();
    const visibility = createNavigationProgressVisibility(setVisible);

    visibility.sync(true);
    vi.advanceTimersByTime(navigationProgressDelay - 1);
    expect(setVisible).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(setVisible).toHaveBeenLastCalledWith(true);
  });

  it("never shows when navigation completes before the delay", () => {
    const setVisible = vi.fn();
    const visibility = createNavigationProgressVisibility(setVisible);

    visibility.sync(true);
    vi.advanceTimersByTime(navigationProgressDelay - 1);
    visibility.sync(false);
    vi.advanceTimersByTime(navigationProgressDelay);

    expect(setVisible.mock.calls).toEqual([[false]]);
  });

  it("hides immediately when pending navigation completes", () => {
    const setVisible = vi.fn();
    const visibility = createNavigationProgressVisibility(setVisible);

    visibility.sync(true);
    vi.advanceTimersByTime(navigationProgressDelay);
    visibility.sync(false);

    expect(setVisible.mock.calls).toEqual([[true], [false]]);
  });

  it("cancels a pending timer when disposed", () => {
    const setVisible = vi.fn();
    const visibility = createNavigationProgressVisibility(setVisible);

    visibility.sync(true);
    vi.advanceTimersByTime(navigationProgressDelay - 1);
    visibility.dispose();
    vi.advanceTimersByTime(navigationProgressDelay);

    expect(setVisible.mock.calls).toEqual([[false]]);
  });

  it("hides and cancels when disposed while visible", () => {
    const setVisible = vi.fn();
    const visibility = createNavigationProgressVisibility(setVisible);

    visibility.sync(true);
    vi.advanceTimersByTime(navigationProgressDelay);
    visibility.dispose();
    vi.advanceTimersByTime(navigationProgressDelay);

    expect(setVisible.mock.calls).toEqual([[true], [false]]);
  });

  it("settles repeated start and cancel cycles without showing", () => {
    const setVisible = vi.fn();
    const visibility = createNavigationProgressVisibility(setVisible);

    for (let cycle = 0; cycle < 3; cycle += 1) {
      visibility.sync(true);
      vi.advanceTimersByTime(navigationProgressDelay - 1);
      visibility.sync(false);
    }
    vi.advanceTimersByTime(navigationProgressDelay);

    expect(setVisible.mock.calls).toEqual([[false], [false], [false]]);
  });
});
