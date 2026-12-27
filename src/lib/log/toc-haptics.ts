// Vibration API: Android Chrome/Edge support it after a gesture; iOS Safari has none.
export function pulseHaptic() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(10);
    }
  } catch {
    // Vibration API may throw when blocked by the browser.
  }
}
