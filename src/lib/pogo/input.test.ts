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

describe("ポゴ入力マシン", () => {
  it("待機状態で始まる", () => {
    const machine = idlePogoInputMachine();
    expect(machine).toEqual({ button: IDLE, keyboard: IDLE });
    expect(pogoInputState(machine)).toEqual(IDLE);
  });

  it("1 回の押下と解放を処理する", () => {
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

  it("入力元をまたいで左とジャンプの押下を同時に保つ", () => {
    let machine = idlePogoInputMachine();
    machine = applyPogoInput(machine, event("keyboard", "left", true));
    machine = applyPogoInput(machine, event("button", "jump", true));
    expect(pogoInputState(machine)).toEqual({
      jump: true,
      left: true,
      right: false,
    });
  });

  it("同じ押下の繰り返しを冪等として扱う", () => {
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

  it("同じ操作のボタン解放後もキーボードの押下を保つ", () => {
    let machine = idlePogoInputMachine();
    machine = applyPogoInput(machine, event("keyboard", "jump", true));
    machine = applyPogoInput(machine, event("button", "jump", true));
    machine = applyPogoInput(machine, event("button", "jump", false));
    expect(pogoInputState(machine).jump).toBe(true);
  });
});

describe("キーボードの割り当て", () => {
  it("移動とジャンプのキーだけを割り当てる", () => {
    expect(controlFromKeyboard("KeyA")).toBe("left");
    expect(controlFromKeyboard("KeyD")).toBe("right");
    expect(controlFromKeyboard("Space")).toBe("jump");
    expect(controlFromKeyboard(" ")).toBe("jump");
    expect(controlFromKeyboard("ArrowLeft")).toBeNull();
    expect(controlFromKeyboard("KeyR")).toBeNull();
  });
});

describe("ポインタの紐付け", () => {
  it("最後のポインタが離されるまで操作の押下を保つ", () => {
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

  it("未知のポインタを無視する", () => {
    const binds: PogoPointerBinds = new Map([[1, "left"]]);
    const released = unbindPointer(binds, 99);
    expect(released.event).toBeNull();
    expect(released.binds).toBe(binds);
  });
});

describe("キーボードとボタンの一致", () => {
  it("同じイベント列から同じ状態を生む", () => {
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
