import type { Adapter } from "@sveltejs/kit";
import { sveltekit } from "@sveltejs/kit/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { varlockVitePlugin } from "@varlock/vite-integration";
import { mdsvex } from "mdsvex";
import type { Plugin } from "vite";
import type { OxlintConfig } from "vite-plus/lint";
import nkzw from "@nkzw/oxlint-config/vite-plus";
import rsvelteRecommended from "@rsvelte/oxlint-plugin/recommended.json" with { type: "json" };
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isMainThread } from "node:worker_threads";
import { defineConfig } from "vite-plus";
import { transformArticleDirectives } from "./src/lib/log/article-directives";
import {
  headingSlug,
  remarkHeadingIds,
} from "./src/lib/log/remark-heading-ids";
import { logFrontmatterPlugin } from "./src/lib/log/vite-plugin";
import { buildZbSearchIndex } from "./src/lib/search/zb-build";
import {
  renderSlideDecorations,
  transformSlideMarkdown,
} from "./src/lib/slides/parser";

const pathSeparatorPattern = /[/\\]/;
// SvelteKit re-evaluates this config in its analyse and prerender workers, which
// only read `adapter.supports` and the optional `adapter.emulate`, which
// adapter-cloudflare does not define. Skipping Wrangler makes the build faster.
async function createAdapter(): Promise<Adapter> {
  if (!isMainThread && process.env.SVELTEKIT_FORK === "true") {
    return {
      adapt() {},
      name: "@sveltejs/adapter-cloudflare",
      supports: { instrumentation: () => true, read: () => true },
    };
  }
  const { default: adapter } = await import("@sveltejs/adapter-cloudflare");
  return adapter();
}

const slideSourcePattern = /src\/content\/slides\//u;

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

const moduleGraphPath = ".svelte-kit/output/module-graph.json";
const trackedModulePattern = /^(?:src|\.svelte-kit)\//u;

function toSourcePath(root: string, id: string): string | undefined {
  const clean = id.split("?")[0];
  if (!clean.startsWith(`${root}/`)) {
    return;
  }
  const sourcePath = clean.slice(root.length + 1);
  return trackedModulePattern.test(sourcePath) ? sourcePath : undefined;
}

function moduleGraphOutput(): Plugin {
  let root = process.cwd();
  const graphs: Record<string, Record<string, Array<string>>> = {};
  return {
    buildEnd() {
      const graph = new Map<string, Set<string>>();
      for (const id of this.getModuleIds()) {
        const importer = toSourcePath(root, id);
        if (!importer) {
          continue;
        }
        const info = this.getModuleInfo(id);
        if (!info) {
          continue;
        }
        for (const importedId of [
          ...info.importedIds,
          ...info.dynamicallyImportedIds,
        ]) {
          const imported = toSourcePath(root, importedId);
          if (!imported || imported === importer) {
            continue;
          }
          const importers = graph.get(imported) ?? new Set<string>();
          importers.add(importer);
          graph.set(imported, importers);
        }
      }
      graphs[this.environment.name] = Object.fromEntries(
        [...graph].map(([key, value]) => [key, [...value].sort()]),
      );
      const outputDir = join(root, ".svelte-kit/output");
      if (!existsSync(outputDir)) {
        return;
      }
      writeFileSync(
        join(root, moduleGraphPath),
        JSON.stringify({ ...graphs.ssr, ...graphs.client }),
      );
    },
    configResolved(config) {
      root = config.root;
    },
    name: "module-graph-output",
  };
}

function markdownTransforms(): Plugin {
  return {
    enforce: "pre",
    name: "markdown-transforms",
    transform: {
      order: "pre",
      handler(code, id) {
        const queryIndex = id.indexOf("?");
        if (
          queryIndex >= 0 &&
          (new URLSearchParams(id.slice(queryIndex + 1)).has("svelte") ||
            /[?&](?:raw|url|worker|sharedworker)\b/u.test(id.slice(queryIndex)))
        ) {
          return;
        }
        const path = queryIndex < 0 ? id : id.slice(0, queryIndex);
        if (!path.endsWith(".md")) {
          return;
        }
        const normalized = path.split(pathSeparatorPattern).join("/");
        const isSlide =
          slideSourcePattern.test(normalized) && path.endsWith(".md");
        return {
          code: isSlide
            ? transformSlideMarkdown(code)
            : transformArticleDirectives(code, id),
          map: null,
        };
      },
    },
  };
}

function slideDecorations(): Plugin {
  return {
    enforce: "pre",
    name: "slide-decorations",
    transform: {
      order: "pre",
      handler(code, id) {
        const queryIndex = id.indexOf("?");
        if (
          queryIndex >= 0 &&
          (new URLSearchParams(id.slice(queryIndex + 1)).has("svelte") ||
            /[?&](?:raw|url|worker|sharedworker)\b/u.test(id.slice(queryIndex)))
        ) {
          return;
        }
        const path = queryIndex < 0 ? id : id.slice(0, queryIndex);
        const normalized = path.split(pathSeparatorPattern).join("/");
        if (!slideSourcePattern.test(normalized) || !path.endsWith(".md")) {
          return;
        }
        return { code: renderSlideDecorations(code), map: null };
      },
    },
  };
}

const rsvelteRules = rsvelteRecommended.rules as Record<
  string,
  "off" | "warn" | "error"
>;

const lint = {
  env: { browser: true, builtin: true, es2024: true, node: true },
  extends: [nkzw],
  globals: {
    $bindable: "readonly",
    $derived: "readonly",
    $effect: "readonly",
    $host: "readonly",
    $inspect: "readonly",
    $props: "readonly",
    $state: "readonly",
    __PREVIEW_EDIT__: "readonly",
    __PREVIEW_PR__: "readonly",
    __PREVIEW_SHA__: "readonly",
    __SVELTE_GRAB_ENABLED__: "readonly",
  } as const,
  ignorePatterns: [
    ".agents/**",
    "AGENTS.md",
    "README.md",
    "skills-lock.json",
    "worker-configuration.d.ts",
    "**/*.d.ts",
  ],
  jsPlugins: ["@rsvelte/oxlint-plugin"],
  overrides: [
    {
      files: ["scripts/**"],
      rules: { "no-console": "off" },
    },
  ],
  rules: {
    ...rsvelteRules,
    "no-inline-comments": "error",
    "no-warning-comments": [
      "error",
      { location: "anywhere", terms: ["TODO", "FIXME", "XXX"] },
    ],
    "svelte/no-at-debug-tags": "off",
    "svelte/no-at-html-tags": "off",
    "svelte/no-navigation-without-resolve": "off",
    "svelte/no-unnecessary-state-wrap": "off",
    "svelte/require-each-key": "off",
  },
} satisfies OxlintConfig;

export default defineConfig(async ({ command, mode }) => ({
  build: {
    rollupOptions: {
      treeshake: {
        moduleSideEffects: (id) =>
          !id.includes("svelte-grab-touch-toggle.svelte"),
      },
    },
  },
  check: {
    fmt: true,
    lint: false,
  },
  define: {
    __PREVIEW_EDIT__: JSON.stringify(
      command === "serve" || process.env.PREVIEW_EDIT === "1",
    ),
    __PREVIEW_PR__: JSON.stringify(process.env.PREVIEW_PR ?? ""),
    __PREVIEW_SHA__: JSON.stringify(process.env.PREVIEW_SHA ?? ""),
    __SVELTE_GRAB_ENABLED__: JSON.stringify(
      process.env.APP_ENV !== "production",
    ),
  },
  devtools: {
    apply: "serve",
  },
  fmt: {
    endOfLine: "lf",
    ignorePatterns: [
      ".agents/**",
      ".svelte-kit/**",
      ".wrangler/**",
      "**/*.svelte",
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
    svelte: false,
    tabWidth: 2,
    useTabs: false,
  },
  lint,
  plugins:
    mode === "test"
      ? [
          svelte({
            compilerOptions: {
              runes: true,
            },
            configFile: false,
          }),
        ]
      : [
          zbSearchDevMiddleware(),
          moduleGraphOutput(),
          logFrontmatterPlugin(),
          varlockVitePlugin(),
          markdownTransforms(),
          mdsvex({
            extensions: [".md"],
            heading_ids: { slug: headingSlug },
            highlight: false,
            parse_plugins: [remarkHeadingIds],
          }),
          slideDecorations(),
          sveltekit({
            adapter: await createAdapter(),
            compilerOptions: {
              runes: ({ filename }) =>
                filename.split(pathSeparatorPattern).includes("node_modules")
                  ? undefined
                  : true,
            },
            csp: {
              directives: {
                "base-uri": ["self"],
                "connect-src": ["self"],
                "default-src": ["self"],
                "font-src": ["self", "data:"],
                "form-action": ["self"],
                "frame-ancestors": ["none"],
                "frame-src": ["self", "https://platform.twitter.com"],
                "img-src": ["self", "https:", "data:"],
                "object-src": ["none"],
                "script-src": ["self", "https://platform.twitter.com"],
                "style-src": ["self"],
                "style-src-attr": ["unsafe-inline"],
              },
              mode: "auto",
            },
          }),
        ],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
}));
