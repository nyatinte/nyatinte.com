import nkzw from "@nkzw/oxlint-config/vite-plus";
import type { OxlintConfig } from "vite-plus/lint";
import { defineConfig } from "vite-plus";

const lint = {
  env: { browser: true, builtin: true, es2024: true, node: true },
  extends: [nkzw],
  ignorePatterns: [
    ".agents/**",
    ".astro/**",
    ".cloudflare/**",
    "AGENTS.md",
    "README.md",
    "skills-lock.json",
    "worker-configuration.d.ts",
    "**/*.d.ts",
    "**/*.astro",
  ],
  overrides: [
    {
      files: ["scripts/**"],
      rules: { "no-console": "off" },
    },
  ],
  rules: {
    "no-inline-comments": "error",
    "no-warning-comments": [
      "error",
      { location: "anywhere", terms: ["TODO", "FIXME", "XXX"] },
    ],
    "typescript/no-explicit-any": "error",
  },
} satisfies OxlintConfig;

export default defineConfig({
  check: {
    fmt: true,
    lint: false,
  },
  fmt: {
    endOfLine: "lf",
    ignorePatterns: [
      ".agents/**",
      ".astro/**",
      ".cloudflare/**",
      ".wrangler/**",
      "**/*.astro",
      "AGENTS.md",
      "build/**",
      "dist/**",
      "pnpm-lock.yaml",
      "skills-lock.json",
      "worker-configuration.d.ts",
    ],
    printWidth: 80,
    singleQuote: false,
    sortPackageJson: false,
    tabWidth: 2,
    useTabs: false,
  },
  lint,
  test: {
    environment: "node",
    exclude: ["src/**/*.browser.test.ts"],
    include: ["src/**/*.test.ts"],
  },
});
