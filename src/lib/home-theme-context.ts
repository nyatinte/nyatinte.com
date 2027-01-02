import { createContext } from "svelte";
import type { HomeTheme } from "./home-theme";

export type HomeThemeControl = {
  readonly theme: HomeTheme | null;
  toggle: () => void;
};

export const [getHomeThemeControl, setHomeThemeControl] =
  createContext<HomeThemeControl>();
