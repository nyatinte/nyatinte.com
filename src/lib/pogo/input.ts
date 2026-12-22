import type { PogoInputState } from "./simulate-types";

export type PogoControl = "left" | "right" | "jump";
export type PogoInputSource = "keyboard" | "button";
export type PogoInputEvent = {
  source: PogoInputSource;
  control: PogoControl;
  pressed: boolean;
};
export type PogoInputMachine = {
  keyboard: PogoInputState;
  button: PogoInputState;
};
export type PogoPointerBinds = ReadonlyMap<number, PogoControl>;
type PogoPointerBindResult = {
  binds: PogoPointerBinds;
  event: PogoInputEvent | null;
};

function idleInputState(): PogoInputState {
  return { jump: false, left: false, right: false };
}

export function idlePogoInputMachine(): PogoInputMachine {
  return { button: idleInputState(), keyboard: idleInputState() };
}

export function applyPogoInput(
  machine: PogoInputMachine,
  event: PogoInputEvent,
): PogoInputMachine {
  const current = machine[event.source];
  if (current[event.control] === event.pressed) {
    return machine;
  }
  const next: PogoInputState = {
    ...current,
    [event.control]: event.pressed,
  };
  return { ...machine, [event.source]: next };
}

export function pogoInputState(machine: PogoInputMachine): PogoInputState {
  return {
    jump: machine.keyboard.jump || machine.button.jump,
    left: machine.keyboard.left || machine.button.left,
    right: machine.keyboard.right || machine.button.right,
  };
}

export function controlFromKeyboard(code: string): PogoControl | null {
  switch (code) {
    case "KeyA":
      return "left";
    case "KeyD":
      return "right";
    case "Space":
    case " ":
      return "jump";
    default:
      return null;
  }
}

function isControlBound(
  binds: PogoPointerBinds,
  control: PogoControl,
): boolean {
  for (const bound of binds.values()) {
    if (bound === control) {
      return true;
    }
  }
  return false;
}

export function bindPointer(
  binds: PogoPointerBinds,
  pointerId: number,
  control: PogoControl,
): PogoPointerBindResult {
  const first = !isControlBound(binds, control);
  const next = new Map(binds);
  next.set(pointerId, control);
  return {
    binds: next,
    event: first ? { source: "button", control, pressed: true } : null,
  };
}

export function unbindPointer(
  binds: PogoPointerBinds,
  pointerId: number,
): PogoPointerBindResult {
  const control = binds.get(pointerId);
  if (control === undefined) {
    return { binds, event: null };
  }
  const next = new Map(binds);
  next.delete(pointerId);
  return {
    binds: next,
    event: isControlBound(next, control)
      ? null
      : { source: "button", control, pressed: false },
  };
}
