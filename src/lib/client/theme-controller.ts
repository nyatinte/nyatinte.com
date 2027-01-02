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

export function initThemeController() {
  const toggles = [
    ...document.querySelectorAll<HTMLButtonElement>(toggleSelector),
  ];
  const announcements = [
    ...document.querySelectorAll<HTMLElement>(announcementSelector),
  ];
  const site = document.querySelector<HTMLElement>(siteSelector);

  let theme = readAppliedHomeTheme();
  let systemTheme: HomeTheme | null = null;
  let orbitTurn: number | null = null;

  function syncThemeColor() {
    if (theme === null) {
      return;
    }
    const content = HOME_THEME_COLOR[theme];
    const metas = [...document.head.querySelectorAll(themeColorSelector)];
    const [only] = metas;
    if (metas.length === 1 && only && !only.hasAttribute("media")) {
      only.setAttribute("content", content);
      return;
    }
    for (const meta of metas) {
      meta.remove();
    }
    const meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    meta.setAttribute("content", content);
    document.head.insertAdjacentElement("beforeend", meta);
  }

  function render() {
    const effectiveTheme = theme ?? systemTheme;
    for (const toggle of toggles) {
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
    syncThemeColor();
  }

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
    render();
  }

  const colorScheme = matchMedia("(prefers-color-scheme: dark)");
  const updateSystemTheme = () => {
    systemTheme = colorScheme.matches ? "dark" : "light";
    render();
  };

  for (const toggle of toggles) {
    toggle.addEventListener("click", toggleTheme);
  }
  colorScheme.addEventListener("change", updateSystemTheme);
  window.addEventListener("pagehide", clearThemeTransition);
  updateSystemTheme();
}
