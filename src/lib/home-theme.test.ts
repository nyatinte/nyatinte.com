import { expect, test } from "vite-plus/test";
import {
  HOME_THEME_ORBIT,
  homeThemeMessage,
  homeThemeOrbitStep,
  nextHomeTheme,
} from "./home-theme";

test("cycles light, evening, and dark", () => {
  expect(nextHomeTheme("light")).toBe("evening");
  expect(nextHomeTheme("evening")).toBe("dark");
  expect(nextHomeTheme("dark")).toBe("light");
});

test("labels each home theme", () => {
  expect(homeThemeMessage("light")).toBe("ライトモードに切り替えました");
  expect(homeThemeMessage("evening")).toBe("夕方モードに切り替えました");
  expect(homeThemeMessage("dark")).toBe("ダークモードに切り替えました");
});

test("turns the orbit in the shortest clockwise direction", () => {
  expect(homeThemeOrbitStep("light", "evening")).toBe(0);
  expect(homeThemeOrbitStep("evening", "dark")).toBe(180);
  expect(homeThemeOrbitStep("dark", "light")).toBe(180);
  expect(HOME_THEME_ORBIT.dark).toBe(180);
});
