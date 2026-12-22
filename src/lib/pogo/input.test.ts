import { describe, expect, it } from "vite-plus/test";
import {
  applyPogoInput,
  bindPointer,
  controlFromKeyboard,
  idlePogoInputMachine,
  pogoInputState,
  unbindPointer,
  type PogoControl,
  type PogoInputEvent,
  type PogoInputMachine,
  type PogoInputSource,
  type PogoPointerBinds,
} from "./input";

const IDLE = { jump: false, left: false, right: false };
const PARITY_SEED = 0x3c_6e_f3_72;
const PARITY_SEQUENCES = 48;
const PARITY_SEQUENCE_LENGTH = 20;

function event(
  source: PogoInputSource,
  control: PogoControl,
  pressed: boolean,
): PogoInputEvent {
  return { control, pressed, source };
}

function applyEvents(
  source: PogoInputSource,
  events: ReadonlyArray<{ control: PogoControl; pressed: boolean }>,
): PogoInputMachine {
  let machine = idlePogoInputMachine();
  for (const next of events) {
    machine = applyPogoInput(
      machine,
      event(source, next.control, next.pressed),
    );
  }
  return machine;
}

function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

describe("pogo input machine", () => {
  it("starts idle", () => {
    const machine = idlePogoInputMachine();
    expect(machine).toEqual({ button: IDLE, keyboard: IDLE });
    expect(pogoInputState(machine)).toEqual(IDLE);
  });

  it("handles a single press and release", () => {
    let machine = idlePogoInputMachine();
    machine = applyPogoInput(machine, event("keyboard", "left", true));
    expect(pogoInputState(machine)).toEqual({
      jump: false,
      left: true,
      right: false,
    });
    machine = applyPogoInput(machine, event("keyboard", "left", false));
    expect(pogoInputState(machine)).toEqual(IDLE);
  });

  it("keeps left and jump pressed together across sources", () => {
    let machine = idlePogoInputMachine();
    machine = applyPogoInput(machine, event("keyboard", "left", true));
    machine = applyPogoInput(machine, event("button", "jump", true));
    expect(pogoInputState(machine)).toEqual({
      jump: true,
      left: true,
      right: false,
    });
  });

  it("treats a repeated down as idempotent", () => {
    const once = applyPogoInput(
      idlePogoInputMachine(),
      event("keyboard", "jump", true),
    );
    const twice = applyPogoInput(once, event("keyboard", "jump", true));
    expect(twice).toEqual(once);
    expect(pogoInputState(twice)).toEqual({
      jump: true,
      left: false,
      right: false,
    });
  });

  it("keeps a keyboard hold after the button on the same control is released", () => {
    let machine = idlePogoInputMachine();
    machine = applyPogoInput(machine, event("keyboard", "jump", true));
    machine = applyPogoInput(machine, event("button", "jump", true));
    machine = applyPogoInput(machine, event("button", "jump", false));
    expect(pogoInputState(machine).jump).toBe(true);
  });

  it("clears every source when reset to idle", () => {
    let machine = idlePogoInputMachine();
    machine = applyPogoInput(machine, event("keyboard", "left", true));
    machine = applyPogoInput(machine, event("button", "jump", true));
    expect(pogoInputState(machine)).not.toEqual(IDLE);
    machine = idlePogoInputMachine();
    expect(pogoInputState(machine)).toEqual(IDLE);
  });
});

describe("keyboard mapping", () => {
  it("maps movement and jump keys only", () => {
    expect(controlFromKeyboard("KeyA")).toBe("left");
    expect(controlFromKeyboard("KeyD")).toBe("right");
    expect(controlFromKeyboard("Space")).toBe("jump");
    expect(controlFromKeyboard(" ")).toBe("jump");
    expect(controlFromKeyboard("ArrowLeft")).toBeNull();
    expect(controlFromKeyboard("KeyR")).toBeNull();
  });
});

describe("pointer binds", () => {
  it("keeps a control pressed until its last pointer is released", () => {
    let binds: PogoPointerBinds = new Map();
    const first = bindPointer(binds, 1, "jump");
    expect(first.event).toEqual(event("button", "jump", true));
    binds = first.binds;

    const second = bindPointer(binds, 2, "jump");
    expect(second.event).toBeNull();
    binds = second.binds;

    const releasedOne = unbindPointer(binds, 1);
    expect(releasedOne.event).toBeNull();
    binds = releasedOne.binds;

    const releasedLast = unbindPointer(binds, 2);
    expect(releasedLast.event).toEqual(event("button", "jump", false));
    expect(releasedLast.binds.size).toBe(0);
  });

  it("ignores an unknown pointer", () => {
    const binds: PogoPointerBinds = new Map([[1, "left"]]);
    const released = unbindPointer(binds, 99);
    expect(released.event).toBeNull();
    expect(released.binds).toBe(binds);
  });
});

describe("keyboard and button parity", () => {
  it("produces the same state for the same event sequence", () => {
    const controls: ReadonlyArray<PogoControl> = ["left", "right", "jump"];
    const next = createPrng(PARITY_SEED);
    for (let sequence = 0; sequence < PARITY_SEQUENCES; sequence += 1) {
      const events: Array<{ control: PogoControl; pressed: boolean }> = [];
      for (let step = 0; step < PARITY_SEQUENCE_LENGTH; step += 1) {
        const index = Math.floor(next() * controls.length);
        events.push({
          control: controls[index] ?? "left",
          pressed: next() < 0.5,
        });
      }
      const fromKeyboard = applyEvents("keyboard", events);
      const fromButton = applyEvents("button", events);
      expect(pogoInputState(fromKeyboard)).toEqual(pogoInputState(fromButton));
    }
  });
});
