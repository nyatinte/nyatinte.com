import type {
  AfterNavigate,
  onNavigate as registerOnNavigate,
} from "$app/navigation";

type NavigateCallback = Parameters<typeof registerOnNavigate>[0];
type AfterNavigateCallback = (navigation: AfterNavigate) => void;

let navigateCallback: NavigateCallback | undefined;
let afterNavigateCallback: AfterNavigateCallback | undefined;

export function onNavigate(callback: NavigateCallback) {
  navigateCallback = callback;
}

export function afterNavigate(callback: AfterNavigateCallback) {
  afterNavigateCallback = callback;
}

export function fireAfterNavigate(type: AfterNavigate["type"] = "link") {
  afterNavigateCallback?.({ type } as AfterNavigate);
}

export function navigate(from: string, to: string) {
  void navigateCallback?.({
    complete: Promise.resolve(),
    from: { url: new URL(from, location.origin) },
    to: { url: new URL(to, location.origin) },
  } as Parameters<NavigateCallback>[0]);
}

export function beforeNavigate() {}
export function goto() {}

export const page = {
  data: {},
  error: null,
  route: { id: "/favorites" },
  status: 200,
  url: new URL("/favorites", location.origin),
};
