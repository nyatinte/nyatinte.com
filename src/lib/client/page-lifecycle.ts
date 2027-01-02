type Cleanup = () => void;
type Setup = () => Cleanup | void;
type PreparationHook = (event: BeforePreparationEvent) => void;
type SwapHook = (event: BeforeSwapEvent) => void;

export interface BeforePreparationEvent extends Event {
  to: URL;
}

export interface BeforeSwapEvent extends Event {
  newDocument: Document;
  to: URL;
  viewTransition: ViewTransition | null;
}

const setups = new Set<Setup>();
const cleanups = new Map<Setup, Cleanup>();
const preparationHooks = new Set<PreparationHook>();
const swapHooks = new Set<SwapHook>();
let initialized = false;
let listening = false;

function runCleanups(): void {
  for (const cleanup of cleanups.values()) {
    cleanup();
  }
  cleanups.clear();
}

function runSetup(setup: Setup): void {
  cleanups.get(setup)?.();
  cleanups.delete(setup);
  const cleanup = setup();
  if (cleanup !== undefined) {
    cleanups.set(setup, cleanup);
  }
}

function listen(): void {
  if (listening) {
    return;
  }
  listening = true;
  initialized = document.readyState === "complete";
  document.addEventListener("astro:before-preparation", (event) => {
    for (const hook of preparationHooks) {
      hook(event as BeforePreparationEvent);
    }
  });
  document.addEventListener("astro:before-swap", (event) => {
    for (const hook of swapHooks) {
      hook(event as BeforeSwapEvent);
    }
    runCleanups();
    initialized = false;
  });
  document.addEventListener("astro:page-load", () => {
    initialized = true;
    runCleanups();
    for (const setup of setups) {
      runSetup(setup);
    }
  });
}

export function onPageLoad(setup: Setup): void {
  listen();
  setups.add(setup);
  if (initialized) {
    runSetup(setup);
  }
}

export function onBeforePreparation(hook: PreparationHook): void {
  listen();
  preparationHooks.add(hook);
}

export function onBeforeSwap(hook: SwapHook): void {
  listen();
  swapHooks.add(hook);
}
