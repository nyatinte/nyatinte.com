import type { onNavigate as registerOnNavigate } from "$app/navigation";

type NavigateCallback = Parameters<typeof registerOnNavigate>[0];

let navigateCallback: NavigateCallback | undefined;

export function onNavigate(callback: NavigateCallback) {
  navigateCallback = callback;
}

export function navigate(
  from: string,
  to: string,
  complete: Promise<void> = Promise.resolve(),
) {
  void navigateCallback?.({
    complete,
    from: { url: new URL(from, location.origin) },
    to: { url: new URL(to, location.origin) },
  } as Parameters<NavigateCallback>[0]);
}

export function afterNavigate() {}
export function beforeNavigate() {}
export function goto() {}

export const page = {
  data: {},
  error: null,
  route: { id: "/favorites" },
  status: 200,
  url: new URL("/favorites", location.origin),
};
