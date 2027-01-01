import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

const appStub = fileURLToPath(
  new URL("src/routes/layout.browser.stub.ts", import.meta.url),
);

export default defineConfig({
  define: { __SVELTE_GRAB_ENABLED__: "false" },
  plugins: [svelte({ compilerOptions: { runes: true }, configFile: false })],
  resolve: {
    alias: { "$app/navigation": appStub, "$app/state": appStub },
  },
  test: {
    browser: {
      enabled: true,
      headless: true,
      instances: [{ browser: "chromium" }],
      provider: playwright({ launchOptions: { channel: "chrome" } }),
      screenshotFailures: false,
      viewport: { height: 720, width: 1280 },
    },
    include: ["src/**/*.browser.test.ts"],
  },
});
