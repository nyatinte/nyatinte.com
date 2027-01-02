import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

export default defineConfig({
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
