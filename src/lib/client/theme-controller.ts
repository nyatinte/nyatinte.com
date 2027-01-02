import {
  type HomeTheme,
  clearThemeTransition,
  homeThemeMessage,
  nextHomeTheme,
  persistHomeTheme,
  readAppliedHomeTheme,
  startThemeTransition,
} from "../home-theme";
import { HOME_THEME_COLOR } from "../home-theme-color";

const toggleSelector = "[data-theme-toggle]";
const iconSelector = "[data-theme-icon]";
const announcementSelector = "[data-theme-announcement]";
const siteSelector = ".site";
const themeColorSelector = 'meta[name="theme-color"]';
const darkSchemeQuery = "(prefers-color-scheme: dark)";

let controller: AbortController | null = null;

function systemTheme(): HomeTheme {
  return matchMedia(darkSchemeQuery).matches ? "dark" : "light";
}

function syncThemeColor(target: Document, theme: HomeTheme) {
  const content = HOME_THEME_COLOR[theme];
  const metas = [...target.head.querySelectorAll(themeColorSelector)];
  const [only] = metas;
  if (metas.length === 1 && only && !only.hasAttribute("media")) {
    only.setAttribute("content", content);
    return;
  }
  for (const meta of metas) {
    meta.remove();
  }
  const meta = target.createElement("meta");
  meta.setAttribute("name", "theme-color");
  meta.setAttribute("content", content);
  target.head.insertAdjacentElement("beforeend", meta);
}

export function syncThemeDocument(target: Document, theme: HomeTheme | null) {
  if (theme !== null) {
    target.documentElement.dataset.homeTheme = theme;
  }
  const effectiveTheme = theme ?? systemTheme();
  for (const toggle of target.querySelectorAll<HTMLButtonElement>(
    toggleSelector,
  )) {
    if (theme === null) {
      toggle.removeAttribute("aria-pressed");
    } else {
      toggle.setAttribute("aria-pressed", String(theme === "dark"));
    }
    const icon = toggle.querySelector<HTMLElement>(iconSelector);
    const iconUrl =
      effectiveTheme === "dark"
        ? icon?.dataset.themeIconSun
        : icon?.dataset.themeIconMoon;
    if (icon && iconUrl) {
      icon.style.maskImage = `url("${iconUrl}")`;
    }
  }
  if (theme !== null) {
    syncThemeColor(target, theme);
  }
}

export function disposeThemeController() {
  controller?.abort();
  controller = null;
}

export function initThemeController() {
  disposeThemeController();
  const current = new AbortController();
  controller = current;
  const { signal } = current;

  const announcements = [
    ...document.querySelectorAll<HTMLElement>(announcementSelector),
  ];
  const site = document.querySelector<HTMLElement>(siteSelector);

  let theme = readAppliedHomeTheme();
  let orbitTurn: number | null = null;

  function toggleTheme() {
    const next = nextHomeTheme(theme);
    startThemeTransition();
    theme = next;
    orbitTurn = (orbitTurn ?? (next === "light" ? 180 : 0)) + 180;
    if (site) {
      site.style.setProperty("--orbit-turn", `${orbitTurn}deg`);
    }
    for (const announcement of announcements) {
      announcement.textContent = homeThemeMessage(next);
    }
    persistHomeTheme(next);
    syncThemeDocument(document, theme);
  }

  for (const toggle of document.querySelectorAll<HTMLButtonElement>(
    toggleSelector,
  )) {
    toggle.addEventListener("click", toggleTheme, { signal });
  }
  matchMedia(darkSchemeQuery).addEventListener(
    "change",
    () => syncThemeDocument(document, theme),
    { signal },
  );
  window.addEventListener("pagehide", clearThemeTransition, { signal });
  syncThemeDocument(document, theme);
}
