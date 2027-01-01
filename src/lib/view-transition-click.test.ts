import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { replayBlockedClick } from "./view-transition-click";

const documentElement = {};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function createTransition() {
  let finish!: () => void;
  const finished = new Promise<undefined>((resolve) => {
    finish = () => resolve(undefined);
  });
  const skipTransition = vi.fn();
  const transition = {
    finished,
    ready: Promise.resolve(undefined),
    skipTransition,
    types: new Set<string>(),
    updateCallbackDone: Promise.resolve(undefined),
  } satisfies ViewTransition;
  return { finish, skipTransition, transition };
}

type EventOverrides = Partial<
  Pick<MouseEvent, "clientX" | "clientY" | "isTrusted" | "metaKey" | "shiftKey">
> & { target?: unknown };

function createEvent(overrides: EventOverrides = {}): MouseEvent {
  const event = new Event("click") as MouseEvent;
  const values = {
    altKey: false,
    bubbles: true,
    button: 0,
    cancelable: true,
    clientX: 12,
    clientY: 34,
    composed: true,
    ctrlKey: false,
    detail: 1,
    isTrusted: true,
    metaKey: false,
    preventDefault: vi.fn(),
    shiftKey: false,
    stopPropagation: vi.fn(),
    target: documentElement,
    view: null,
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(event, key, { configurable: true, value });
  }
  return event;
}

function stubMouseEvent(): Array<MouseEventInit> {
  const calls: Array<MouseEventInit> = [];
  vi.stubGlobal(
    "MouseEvent",
    function MouseEventStub(_type: string, init: MouseEventInit) {
      calls.push(init);
      return new Event("click", {
        bubbles: init.bubbles,
        cancelable: init.cancelable,
        composed: init.composed,
      });
    },
  );
  return calls;
}

describe("replayBlockedClick", () => {
  it("修飾キーを引き継いで本来の要素に click を再生する", async () => {
    const dispatched = stubMouseEvent();
    const target = new EventTarget();
    const dispatchEvent = vi.spyOn(target, "dispatchEvent");
    const elementFromPoint = vi.fn(() => target as Element);
    vi.stubGlobal("document", { documentElement, elementFromPoint });

    const event = createEvent({
      clientX: 120,
      clientY: 240,
      metaKey: true,
      shiftKey: true,
    });
    const { finish, skipTransition, transition } = createTransition();

    const pending = replayBlockedClick(event, transition);

    expect(event.preventDefault).toHaveBeenCalled();
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(skipTransition).toHaveBeenCalled();

    finish();
    await pending;

    expect(elementFromPoint).toHaveBeenCalledWith(120, 240);
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect(dispatched[0]).toMatchObject({
      bubbles: true,
      button: 0,
      cancelable: true,
      clientX: 120,
      clientY: 240,
      composed: true,
      detail: 1,
      metaKey: true,
      shiftKey: true,
    });
  });

  it("skipTransition 後、finished を待ってから要素を探す", async () => {
    const elementFromPoint = vi.fn(() => null);
    vi.stubGlobal("document", { documentElement, elementFromPoint });
    const { finish, skipTransition, transition } = createTransition();

    const pending = replayBlockedClick(createEvent(), transition);

    expect(skipTransition).toHaveBeenCalled();
    expect(elementFromPoint).not.toHaveBeenCalled();

    finish();
    await pending;

    expect(elementFromPoint).toHaveBeenCalledWith(12, 34);
  });

  it("本来の要素に届いたクリックには触らない", async () => {
    const elementFromPoint = vi.fn(() => null);
    vi.stubGlobal("document", { documentElement, elementFromPoint });
    const { skipTransition, transition } = createTransition();
    const event = createEvent({ target: { id: "link" } });

    await replayBlockedClick(event, transition);

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(skipTransition).not.toHaveBeenCalled();
    expect(elementFromPoint).not.toHaveBeenCalled();
  });

  it("再生したクリック（isTrusted=false）には触らない", async () => {
    const elementFromPoint = vi.fn(() => null);
    vi.stubGlobal("document", { documentElement, elementFromPoint });
    const { skipTransition, transition } = createTransition();
    const event = createEvent({ isTrusted: false });

    await replayBlockedClick(event, transition);

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(skipTransition).not.toHaveBeenCalled();
    expect(elementFromPoint).not.toHaveBeenCalled();
  });

  it("finished が reject しても再生する", async () => {
    stubMouseEvent();
    const target = new EventTarget();
    const dispatchEvent = vi.spyOn(target, "dispatchEvent");
    const elementFromPoint = vi.fn(() => target as Element);
    vi.stubGlobal("document", { documentElement, elementFromPoint });
    const transition = {
      finished: Promise.reject<undefined>(new Error("aborted")),
      ready: Promise.resolve(undefined),
      skipTransition: vi.fn(),
      types: new Set<string>(),
      updateCallbackDone: Promise.resolve(undefined),
    } satisfies ViewTransition;

    await replayBlockedClick(createEvent(), transition);

    expect(dispatchEvent).toHaveBeenCalledTimes(1);
  });
});
