import { cloudflare } from "@cloudflare/vite-plugin";
import nkzw from "@nkzw/oxlint-config";
import solid from "@solidjs/vite-plugin";
import solidGrab from "solid-grab/vite";
import { varlockVitePlugin } from "@varlock/vite-integration";
import { fileRoutes } from "filesystem-routing/vite";
import type { Plugin } from "vite";
import { defineConfig } from "vite-plus";
import { logMarkdownPlugin } from "./src/lib/log/markdown-plugin";
import { logFrontmatterPlugin } from "./src/lib/log/vite-plugin";
import { buildZbSearchIndex } from "./src/lib/search/zb-build";

function zbSearchDevMiddleware(): Plugin {
  return {
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if ((request.url?.split("?")[0] ?? "") !== "/zbsearch/index.zbsb") {
          next();
          return;
        }
        try {
          const { bytes } = buildZbSearchIndex("src/content/log");
          response.setHeader("Content-Type", "application/octet-stream");
          response.setHeader("Cache-Control", "no-store");
          response.end(Buffer.from(bytes));
        } catch (error) {
          next(error);
        }
      });
    },
    name: "zbsearch-dev",
  };
}

const lint = {
  env: { browser: true, builtin: true, es2024: true, node: true },
  extends: [nkzw],
  globals: {
    __PREVIEW_EDIT__: "readonly",
    __PREVIEW_PR__: "readonly",
    __PREVIEW_SHA__: "readonly",
    __SOLID_GRAB_ENABLED__: "readonly",
  },
  ignorePatterns: [
    ".agents/**",
    "AGENTS.md",
    "README.md",
    "legacy-svelte/**",
    "skills-lock.json",
    "worker-configuration.d.ts",
    "**/*.d.ts",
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
    "react/no-unescaped-entities": "off",
    "react/no-unknown-property": "off",
  },
};

export default defineConfig(({ command, mode }) => ({
  check: {
    fmt: true,
    lint: false,
  },
  devtools: {
    apply: "serve",
  },
  define: {
    __PREVIEW_EDIT__: JSON.stringify(
      command === "serve" || process.env.PREVIEW_EDIT === "1",
    ),
    __PREVIEW_PR__: JSON.stringify(process.env.PREVIEW_PR ?? ""),
    __PREVIEW_SHA__: JSON.stringify(process.env.PREVIEW_SHA ?? ""),
    __SOLID_GRAB_ENABLED__: JSON.stringify(
      process.env.APP_ENV !== "production",
    ),
  },
  fmt: {
    endOfLine: "lf",
    ignorePatterns: [
      ".agents/**",
      ".wrangler/**",
      "AGENTS.md",
      "build/**",
      "dist/**",
      "legacy-svelte/**",
      "src/content/**",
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
  plugins:
    mode === "test"
      ? [fileRoutes({ httpMethods: true }), ...logMarkdownPlugin(), solid()]
      : [
          zbSearchDevMiddleware(),
          logFrontmatterPlugin(),
          varlockVitePlugin(),
          cloudflare({ viteEnvironment: { name: "ssr" } }),
          fileRoutes({ httpMethods: true }),
          ...logMarkdownPlugin(),
          ...(process.env.APP_ENV === "production"
            ? []
            : [solidGrab({ autoImport: false })]),
          solid({
            extensions: [".jsx", ".tsx"],
            ssr: true,
            start: { middleware: "./src/middleware.ts" },
          }),
        ],
  publicDir: "static",
  test: {
    environment: "node",
    exclude: ["legacy-svelte/**", "node_modules/**", "dist/**"],
    include: ["src/**/*.test.ts"],
  },
}));
