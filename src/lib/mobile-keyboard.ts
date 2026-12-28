export const MOBILE_NAV_MEDIA_QUERY =
  "(width < 500px), (width <= 700px) and (height > 420px)";
export const KEYBOARD_HEIGHT_THRESHOLD = 120;

const nonTextInputTypes = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

type EditableCandidate = {
  disabled?: unknown;
  readOnly?: unknown;
  inputMode?: unknown;
  isContentEditable?: unknown;
  tagName?: unknown;
  type?: unknown;
  getAttribute?: (name: string) => string | null;
};

type FocusLikeEvent = Event & {
  target?: EventTarget | null;
  relatedTarget?: EventTarget | null;
};

type MediaQueryLike = {
  matches: boolean;
  addEventListener: (type: "change", listener: () => void) => void;
  removeEventListener: (type: "change", listener: () => void) => void;
};

type ViewportLike = {
  width: number;
  height: number;
  addEventListener: (type: "resize", listener: () => void) => void;
  removeEventListener: (type: "resize", listener: () => void) => void;
};

type WindowLike = {
  innerWidth: number;
  innerHeight: number;
  visualViewport?: ViewportLike | null;
  matchMedia: (query: string) => MediaQueryLike;
  addEventListener: (type: "resize", listener: () => void) => void;
  removeEventListener: (type: "resize", listener: () => void) => void;
};

type DocumentLike = {
  activeElement: unknown;
  addEventListener: (
    type: "focusin" | "focusout",
    listener: (event: FocusLikeEvent) => void,
  ) => void;
  removeEventListener: (
    type: "focusin" | "focusout",
    listener: (event: FocusLikeEvent) => void,
  ) => void;
};

export type MobileKeyboardEnvironment = {
  window: WindowLike;
  document: DocumentLike;
  threshold?: number;
};

export type MobileKeyboardObserver = {
  sync: () => void;
  destroy: () => void;
};

export function isEditableElement(target: unknown): boolean {
  if (!target || typeof target !== "object") {
    return false;
  }

  const element = target as EditableCandidate;
  if (element.disabled || element.readOnly) {
    return false;
  }

  const inputMode = (
    typeof element.inputMode === "string"
      ? element.inputMode
      : (element.getAttribute?.("inputmode") ?? "")
  ).toLowerCase();
  if (inputMode === "none") {
    return false;
  }

  const tag =
    typeof element.tagName === "string" ? element.tagName.toUpperCase() : "";
  if (tag === "TEXTAREA") {
    return true;
  }
  if (tag === "INPUT") {
    const rawType =
      typeof element.type === "string" && element.type !== ""
        ? element.type
        : (element.getAttribute?.("type") ?? "text");
    return !nonTextInputTypes.has(rawType.toLowerCase());
  }

  if (element.isContentEditable === true) {
    return true;
  }
  const contentEditable = element.getAttribute?.("contenteditable");
  if (typeof contentEditable === "string") {
    const normalized = contentEditable.toLowerCase();
    return (
      normalized === "" ||
      normalized === "true" ||
      normalized === "plaintext-only"
    );
  }
  return false;
}

export function observeMobileKeyboard(
  onChange: (open: boolean) => void,
  env?: MobileKeyboardEnvironment,
): MobileKeyboardObserver {
  const win = env?.window ?? window;
  const doc = env?.document ?? document;
  const threshold = env?.threshold ?? KEYBOARD_HEIGHT_THRESHOLD;
  const viewport = win.visualViewport ?? null;
  const mediaQuery = win.matchMedia(MOBILE_NAV_MEDIA_QUERY);

  const getHeight = () =>
    viewport ? Math.min(viewport.height, win.innerHeight) : win.innerHeight;
  const getWidth = () => viewport?.width ?? win.innerWidth;

  let baselineHeight = getHeight();
  let lastWidth = getWidth();
  let editableFocused = false;
  let sawViewportShrink = false;
  let emitted = false;

  function emit(next: boolean) {
    if (next === emitted) {
      return;
    }
    emitted = next;
    onChange(next);
  }

  function reset() {
    editableFocused = false;
    sawViewportShrink = false;
    baselineHeight = getHeight();
    lastWidth = getWidth();
    emit(false);
  }

  function startEditing() {
    if (!editableFocused) {
      const height = getHeight();
      const width = getWidth();
      const widthChanged = width !== lastWidth;
      lastWidth = width;
      if (widthChanged || height > baselineHeight) {
        baselineHeight = height;
        sawViewportShrink = false;
      } else {
        sawViewportShrink = baselineHeight - height >= threshold;
      }
    }
    editableFocused = true;
    emit(true);
  }

  function sync() {
    if (!mediaQuery.matches || !isEditableElement(doc.activeElement)) {
      reset();
      return;
    }
    startEditing();
  }

  function handleFocusIn(event: FocusLikeEvent) {
    if (!mediaQuery.matches || !isEditableElement(event.target)) {
      editableFocused = false;
      sawViewportShrink = false;
      emit(false);
      return;
    }
    startEditing();
  }

  function handleFocusOut(event: FocusLikeEvent) {
    if (isEditableElement(event.relatedTarget)) {
      return;
    }
    editableFocused = false;
    sawViewportShrink = false;
    emit(false);
  }

  function handleResize() {
    const width = getWidth();
    const height = getHeight();
    const widthChanged = width !== lastWidth;
    lastWidth = width;

    if (!mediaQuery.matches) {
      editableFocused = false;
      sawViewportShrink = false;
      baselineHeight = height;
      emit(false);
      return;
    }

    if (widthChanged) {
      baselineHeight = height;
      sawViewportShrink = false;
      return;
    }

    if (!editableFocused) {
      baselineHeight = height;
      return;
    }

    const delta = baselineHeight - height;
    if (delta >= threshold) {
      sawViewportShrink = true;
      emit(true);
      return;
    }
    if (sawViewportShrink) {
      sawViewportShrink = false;
      baselineHeight = height;
      emit(false);
      return;
    }
    if (height > baselineHeight) {
      if (!emitted) {
        baselineHeight = height;
      } else if (height - baselineHeight >= threshold) {
        baselineHeight = height;
        emit(false);
      }
    }
  }

  function handleMediaChange() {
    sync();
  }

  doc.addEventListener("focusin", handleFocusIn);
  doc.addEventListener("focusout", handleFocusOut);
  win.addEventListener("resize", handleResize);
  viewport?.addEventListener("resize", handleResize);
  mediaQuery.addEventListener("change", handleMediaChange);

  sync();

  return {
    destroy() {
      doc.removeEventListener("focusin", handleFocusIn);
      doc.removeEventListener("focusout", handleFocusOut);
      win.removeEventListener("resize", handleResize);
      viewport?.removeEventListener("resize", handleResize);
      mediaQuery.removeEventListener("change", handleMediaChange);
    },
    sync,
  };
}
