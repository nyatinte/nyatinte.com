import { describe, expect, it } from "vite-plus/test";
import {
  MOBILE_NAV_MEDIA_QUERY,
  isEditableElement,
  observeMobileKeyboard,
  type MobileKeyboardEnvironment,
} from "./mobile-keyboard";

type FakeElement = {
  tagName: string;
  type?: string;
  disabled?: boolean;
  readOnly?: boolean;
  inputMode?: string;
  isContentEditable?: boolean;
  getAttribute: (name: string) => string | null;
};

function createElement(
  tagName: string,
  options: {
    type?: string;
    disabled?: boolean;
    readOnly?: boolean;
    inputMode?: string;
    isContentEditable?: boolean;
    attrs?: Record<string, string>;
  } = {},
): FakeElement {
  const attrs = new Map(
    Object.entries(options.attrs ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return {
    disabled: options.disabled,
    getAttribute: (name) => attrs.get(name.toLowerCase()) ?? null,
    inputMode: options.inputMode,
    isContentEditable: options.isContentEditable,
    readOnly: options.readOnly,
    tagName,
    type: options.type,
  };
}

function evaluateMediaQuery(
  query: string,
  width: number,
  height: number,
): boolean {
  return query.split(",").some((branch) =>
    branch
      .trim()
      .split(/\s+and\s+/)
      .every((condition) => {
        const range = condition
          .trim()
          .match(/^\(\s*(width|height)\s*(<=|>=|<|>)\s*(\d+)px\s*\)$/i);
        if (range) {
          const value = range[1].toLowerCase() === "width" ? width : height;
          const target = Number(range[3]);
          if (range[2] === "<=") {
            return value <= target;
          }
          if (range[2] === ">=") {
            return value >= target;
          }
          if (range[2] === "<") {
            return value < target;
          }
          return value > target;
        }
        const bound = condition
          .trim()
          .match(/^\(\s*(min|max)-(width|height)\s*:\s*(\d+)px\s*\)$/i);
        if (bound) {
          const value = bound[2].toLowerCase() === "width" ? width : height;
          const target = Number(bound[3]);
          return bound[1].toLowerCase() === "max"
            ? value <= target
            : value >= target;
        }
        return false;
      }),
  );
}

function createFakeEnv(options: {
  mobile?: boolean;
  width?: number;
  height?: number;
  hasVisualViewport?: boolean;
}) {
  const docTarget = new EventTarget();
  const winTarget = new EventTarget();
  const viewportTarget = new EventTarget();
  const mediaTarget = new EventTarget();

  let activeElement: FakeElement | null = null;
  let width = options.width ?? (options.mobile === false ? 1280 : 390);
  let height = options.height ?? 844;
  let layoutHeight = height;
  let query = MOBILE_NAV_MEDIA_QUERY;
  let matches =
    options.mobile ?? evaluateMediaQuery(query, width, layoutHeight);

  const visualViewport =
    options.hasVisualViewport === false
      ? null
      : {
          addEventListener: viewportTarget.addEventListener.bind(
            viewportTarget,
          ) as MobileKeyboardEnvironment["window"]["addEventListener"],
          get height() {
            return height;
          },
          removeEventListener: viewportTarget.removeEventListener.bind(
            viewportTarget,
          ) as MobileKeyboardEnvironment["window"]["removeEventListener"],
          get width() {
            return width;
          },
        };

  const mediaQuery = {
    addEventListener: mediaTarget.addEventListener.bind(mediaTarget),
    get matches() {
      return matches;
    },
    removeEventListener: mediaTarget.removeEventListener.bind(mediaTarget),
  };

  function updateMatches() {
    const nextMatches = evaluateMediaQuery(query, width, layoutHeight);
    if (nextMatches === matches) {
      return;
    }
    matches = nextMatches;
    mediaTarget.dispatchEvent(new Event("change"));
  }

  const env: MobileKeyboardEnvironment = {
    document: {
      get activeElement() {
        return activeElement;
      },
      addEventListener: docTarget.addEventListener.bind(
        docTarget,
      ) as MobileKeyboardEnvironment["document"]["addEventListener"],
      removeEventListener: docTarget.removeEventListener.bind(
        docTarget,
      ) as MobileKeyboardEnvironment["document"]["removeEventListener"],
    },
    window: {
      addEventListener: winTarget.addEventListener.bind(
        winTarget,
      ) as MobileKeyboardEnvironment["window"]["addEventListener"],
      get innerHeight() {
        return layoutHeight;
      },
      get innerWidth() {
        return width;
      },
      matchMedia: (nextQuery) => {
        query = nextQuery;
        matches = evaluateMediaQuery(query, width, layoutHeight);
        return mediaQuery;
      },
      removeEventListener: winTarget.removeEventListener.bind(
        winTarget,
      ) as MobileKeyboardEnvironment["window"]["removeEventListener"],
      visualViewport,
    },
  };

  function focus(target: FakeElement) {
    activeElement = target;
    const event = new Event("focusin") as Event & { target: unknown };
    Object.defineProperty(event, "target", { value: target });
    docTarget.dispatchEvent(event);
  }

  function blur(relatedTarget: FakeElement | null = null) {
    activeElement = relatedTarget;
    const event = new Event("focusout") as Event & { relatedTarget: unknown };
    Object.defineProperty(event, "relatedTarget", { value: relatedTarget });
    docTarget.dispatchEvent(event);
  }

  function resizeViewport(nextHeight: number, nextWidth = width) {
    height = nextHeight;
    layoutHeight = nextHeight;
    width = nextWidth;
    updateMatches();
    if (visualViewport) {
      viewportTarget.dispatchEvent(new Event("resize"));
    } else {
      winTarget.dispatchEvent(new Event("resize"));
    }
  }

  function resizeVisualViewport(nextHeight: number, nextWidth = width) {
    height = nextHeight;
    width = nextWidth;
    updateMatches();
    viewportTarget.dispatchEvent(new Event("resize"));
  }

  function resizeLayoutViewport(nextHeight: number, nextWidth = width) {
    layoutHeight = nextHeight;
    width = nextWidth;
    updateMatches();
    winTarget.dispatchEvent(new Event("resize"));
  }

  function setMobile(nextMobile: boolean) {
    matches = nextMobile;
    mediaTarget.dispatchEvent(new Event("change"));
  }

  function setActiveElement(target: FakeElement | null) {
    activeElement = target;
  }

  return {
    blur,
    env,
    focus,
    resizeLayoutViewport,
    resizeViewport,
    resizeVisualViewport,
    setActiveElement,
    setMobile,
  };
}

describe("isEditableElement", () => {
  it("treats text-like inputs, textarea, and contenteditable as editable", () => {
    for (const type of [
      undefined,
      "text",
      "search",
      "email",
      "url",
      "tel",
      "password",
      "number",
    ]) {
      expect(isEditableElement(createElement("input", { type }))).toBe(true);
    }
    expect(isEditableElement(createElement("textarea"))).toBe(true);
    expect(
      isEditableElement(
        createElement("div", { attrs: { contenteditable: "" } }),
      ),
    ).toBe(true);
    expect(
      isEditableElement(
        createElement("div", { attrs: { contenteditable: "true" } }),
      ),
    ).toBe(true);
    expect(
      isEditableElement(
        createElement("div", { attrs: { contenteditable: "plaintext-only" } }),
      ),
    ).toBe(true);
    expect(
      isEditableElement(createElement("div", { isContentEditable: true })),
    ).toBe(true);
  });

  it("excludes non-text inputs, disabled/readonly fields, inputmode=none, and contenteditable=false", () => {
    for (const type of [
      "checkbox",
      "radio",
      "button",
      "submit",
      "reset",
      "range",
      "file",
      "hidden",
      "color",
      "image",
    ]) {
      expect(isEditableElement(createElement("input", { type }))).toBe(false);
    }
    expect(
      isEditableElement(
        createElement("input", { disabled: true, type: "text" }),
      ),
    ).toBe(false);
    expect(
      isEditableElement(
        createElement("input", { readOnly: true, type: "text" }),
      ),
    ).toBe(false);
    expect(
      isEditableElement(
        createElement("input", { inputMode: "none", type: "text" }),
      ),
    ).toBe(false);
    expect(
      isEditableElement(
        createElement("input", {
          attrs: { inputmode: "none" },
          type: "text",
        }),
      ),
    ).toBe(false);
    expect(
      isEditableElement(
        createElement("div", { attrs: { contenteditable: "false" } }),
      ),
    ).toBe(false);
    expect(isEditableElement(createElement("button"))).toBe(false);
    expect(isEditableElement(createElement("a"))).toBe(false);
    expect(isEditableElement(null)).toBe(false);
  });
});

describe("observeMobileKeyboard", () => {
  it("hides navigation on mobile when editable elements receive focus and restores on blur", () => {
    const fake = createFakeEnv({ mobile: true });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    const search = createElement("input", { type: "search" });
    fake.focus(search);
    expect(states).toEqual([true]);

    fake.blur(null);
    expect(states).toEqual([true, false]);

    fake.focus(createElement("textarea"));
    expect(states).toEqual([true, false, true]);

    fake.blur(null);
    expect(states).toEqual([true, false, true, false]);

    fake.focus(
      createElement("div", { attrs: { contenteditable: "plaintext-only" } }),
    );
    expect(states).toEqual([true, false, true, false, true]);

    observer.destroy();
  });

  it("ignores non-editable elements on mobile", () => {
    const fake = createFakeEnv({ mobile: true });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.focus(createElement("input", { type: "checkbox" }));
    fake.focus(createElement("input", { type: "radio" }));
    fake.focus(createElement("input", { type: "range" }));
    fake.focus(createElement("input", { disabled: true, type: "text" }));
    fake.focus(createElement("input", { inputMode: "none", type: "text" }));
    fake.focus(createElement("button"));
    expect(states).toEqual([]);

    observer.destroy();
  });

  it("keeps navigation visible on desktop and restores when resizing from mobile to desktop", () => {
    const desktop = createFakeEnv({ mobile: false });
    const desktopStates: Array<boolean> = [];
    const desktopObserver = observeMobileKeyboard(
      (open) => desktopStates.push(open),
      desktop.env,
    );
    desktop.focus(createElement("input", { type: "search" }));
    desktop.resizeViewport(400);
    expect(desktopStates).toEqual([]);
    desktopObserver.destroy();

    const mobile = createFakeEnv({ mobile: true });
    const mobileStates: Array<boolean> = [];
    const mobileObserver = observeMobileKeyboard(
      (open) => mobileStates.push(open),
      mobile.env,
    );
    mobile.focus(createElement("input", { type: "text" }));
    mobile.setMobile(false);
    expect(mobileStates).toEqual([true, false]);
    mobileObserver.destroy();
  });

  it("does not emit false when focus moves directly between editable elements", () => {
    const fake = createFakeEnv({ mobile: true });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    const first = createElement("input", { type: "text" });
    const second = createElement("textarea");
    fake.focus(first);
    fake.blur(second);
    fake.focus(second);
    expect(states).toEqual([true]);

    observer.destroy();
  });

  it("restores navigation when visualViewport restores while input stays focused and re-hides on shrink", () => {
    const fake = createFakeEnv({ height: 844, mobile: true, width: 390 });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.focus(createElement("input", { type: "search" }));
    fake.resizeVisualViewport(490);
    expect(states).toEqual([true]);

    fake.resizeVisualViewport(844);
    expect(states).toEqual([true, false]);

    fake.resizeVisualViewport(500);
    expect(states).toEqual([true, false, true]);

    observer.destroy();
  });

  it("detects layout viewport shrink when visualViewport stays unchanged", () => {
    const fake = createFakeEnv({ height: 844, mobile: true, width: 390 });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.focus(createElement("input", { type: "search" }));
    fake.resizeLayoutViewport(490);
    expect(states).toEqual([true]);

    fake.resizeVisualViewport(490);
    fake.resizeLayoutViewport(844);
    fake.resizeVisualViewport(844);
    expect(states).toEqual([true, false]);

    observer.destroy();
  });

  it("restores navigation when the viewport expands after focus began while compressed", () => {
    const fake = createFakeEnv({ height: 844, mobile: true, width: 390 });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.resizeViewport(500);
    fake.focus(createElement("input", { type: "search" }));
    expect(states).toEqual([true]);

    fake.resizeViewport(844);
    expect(states).toEqual([true, false]);

    observer.destroy();
  });

  it("restores navigation when the viewport expands across multiple incremental frames", () => {
    const fake = createFakeEnv({ height: 844, mobile: true, width: 390 });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.resizeViewport(500);
    fake.focus(createElement("input", { type: "search" }));
    expect(states).toEqual([true]);

    fake.resizeViewport(580);
    expect(states).toEqual([true]);

    fake.resizeViewport(660);
    fake.resizeViewport(750);
    fake.resizeViewport(844);
    expect(states).toEqual([true, false]);

    observer.destroy();
  });

  it("keeps navigation visible on landscape phones where it is not bottom-fixed", () => {
    const fake = createFakeEnv({ height: 375, width: 667 });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.focus(createElement("input", { type: "search" }));
    expect(states).toEqual([]);

    observer.destroy();
  });

  it("restores navigation when rotating from portrait to landscape while focused", () => {
    const fake = createFakeEnv({ height: 667, width: 375 });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.focus(createElement("input", { type: "search" }));
    expect(states).toEqual([true]);

    fake.resizeViewport(375, 667);
    expect(states).toEqual([true, false]);

    observer.destroy();
  });

  it("restores navigation after a temporary blur between editable fields", () => {
    const fake = createFakeEnv({ height: 844, mobile: true, width: 390 });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.focus(createElement("input", { type: "search" }));
    fake.resizeVisualViewport(500);
    fake.blur(null);
    fake.focus(createElement("textarea"));
    fake.resizeVisualViewport(844);
    expect(states).toEqual([true, false, true, false]);

    observer.destroy();
  });

  it("ignores small viewport height fluctuations such as address bar toggles", () => {
    const fake = createFakeEnv({ height: 844, mobile: true, width: 390 });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.focus(createElement("input", { type: "search" }));
    fake.resizeViewport(794);
    fake.resizeViewport(844);
    expect(states).toEqual([true]);

    observer.destroy();
  });

  it("falls back to focus and blur when visualViewport is unavailable", () => {
    const fake = createFakeEnv({
      hasVisualViewport: false,
      height: 844,
      mobile: true,
    });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.focus(createElement("input", { type: "search" }));
    expect(states).toEqual([true]);

    fake.blur(null);
    expect(states).toEqual([true, false]);

    observer.destroy();
  });

  it("restores navigation on sync after unmounting a focused element and stops after destroy", () => {
    const fake = createFakeEnv({ mobile: true });
    const states: Array<boolean> = [];
    const observer = observeMobileKeyboard(
      (open) => states.push(open),
      fake.env,
    );

    fake.focus(createElement("input", { type: "search" }));
    fake.setActiveElement(null);
    observer.sync();
    expect(states).toEqual([true, false]);

    observer.destroy();
    fake.focus(createElement("input", { type: "search" }));
    expect(states).toEqual([true, false]);
  });
});
