import { millisecondsUntilNextLocalDay } from "./format-date";

let now = $state<Date | null>(null);
let subscribers = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function refresh() {
  now = new Date();
}

function schedule() {
  clearTimeout(timer);
  const current = new Date();
  timer = setTimeout(() => {
    refresh();
    schedule();
  }, millisecondsUntilNextLocalDay(current));
}

function handleVisibilityChange() {
  if (document.hidden) {
    return;
  }
  refresh();
  schedule();
}

export function localNow(): Date | null {
  return now;
}

export function subscribeToLocalClock() {
  if (subscribers === 0) {
    refresh();
    schedule();
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }
  subscribers += 1;
  return () => {
    subscribers -= 1;
    if (subscribers === 0) {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
  };
}
