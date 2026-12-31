export type HomeTheme = "light" | "dark";

const THEME_TRANSITION_TIMEOUT = 1600;

let themeTransitionTimer: number | undefined;

export function clearThemeTransition() {
  clearTimeout(themeTransitionTimer);
  themeTransitionTimer = undefined;
  delete document.documentElement.dataset.themeTransition;
}

export function startThemeTransition() {
  clearThemeTransition();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  document.documentElement.dataset.themeTransition = "";
  themeTransitionTimer = window.setTimeout(
    clearThemeTransition,
    THEME_TRANSITION_TIMEOUT,
  );
}

export function readAppliedHomeTheme(): HomeTheme | null {
  const saved = document.documentElement.dataset.homeTheme;
  if (saved === "light" || saved === "dark") {
    return saved;
  }
  return null;
}

export function nextHomeTheme(current: HomeTheme | null): HomeTheme {
  const dark = current
    ? current === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  return dark ? "light" : "dark";
}

export function homeThemeMessage(theme: HomeTheme) {
  return `${theme === "dark" ? "ダーク" : "ライト"}モードに切り替えました`;
}

export function persistHomeTheme(theme: HomeTheme) {
  document.documentElement.dataset.homeTheme = theme;
  try {
    localStorage.setItem("nyatinte-home-theme", theme);
  } catch {
    // The current page remains usable when storage is unavailable.
  }
}
