import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

export default defineConfig({
  plugins: [
    svelte({
      compilerOptions: { runes: true },
      configFile: false,
    }),
  ],
  test: {
    include: ["src/**/*.vrt.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      instances: [{ browser: "chromium" }],
      provider: playwright(),
      screenshotFailures: true,
      viewport: { height: 720, width: 414 },
      expect: {
        toMatchScreenshot: {
          comparatorOptions: { allowedMismatchedPixelRatio: 0.01 },
        },
      },
    },
  },
});
