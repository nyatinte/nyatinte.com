export type HomeTheme = "light" | "evening" | "dark";

export const HOME_THEME_ORDER = ["light", "evening", "dark"] as const;

export const HOME_THEME_ORBIT: Record<HomeTheme, number> = {
  light: 0,
  evening: 0,
  dark: 180,
};

const HOME_THEME_LABEL: Record<HomeTheme, string> = {
  light: "ライト",
  evening: "夕方",
  dark: "ダーク",
};

export function isHomeTheme(value: string | undefined): value is HomeTheme {
  return value === "light" || value === "evening" || value === "dark";
}

export function readAppliedHomeTheme(): HomeTheme | null {
  const saved = document.documentElement.dataset.homeTheme;
  return isHomeTheme(saved) ? saved : null;
}

export function resolveHomeTheme(current: HomeTheme | null): HomeTheme {
  if (current) {
    return current;
  }
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function nextHomeTheme(current: HomeTheme | null): HomeTheme {
  const index = HOME_THEME_ORDER.indexOf(resolveHomeTheme(current));
  return HOME_THEME_ORDER[(index + 1) % HOME_THEME_ORDER.length] ?? "light";
}

export function homeThemeOrbitStep(from: HomeTheme, to: HomeTheme): number {
  return (HOME_THEME_ORBIT[to] - HOME_THEME_ORBIT[from] + 360) % 360;
}

export function homeThemeMessage(theme: HomeTheme) {
  return `${HOME_THEME_LABEL[theme]}モードに切り替えました`;
}

export function persistHomeTheme(theme: HomeTheme) {
  document.documentElement.dataset.homeTheme = theme;
  try {
    localStorage.setItem("nyatinte-home-theme", theme);
  } catch {
    // The current page remains usable when storage is unavailable.
  }
}
