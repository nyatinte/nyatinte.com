import cloudflare from "@astrojs/cloudflare";
import varlockAstroIntegration from "@varlock/astro-integration";
import type { AstroIntegration } from "astro";
import { defineConfig, svgoOptimizer } from "astro/config";
import { cpSync, existsSync, rmSync } from "node:fs";
import type { Plugin } from "vite";
import { logFrontmatterPlugin } from "./src/lib/log/vite-plugin";
import { buildZbSearchIndex } from "./src/lib/search/zb-build";

// @astrojs/cloudflare v15 emits `.cloudflare/output` for the `cf` CLI, which
// causes `wrangler preview` / `wrangler versions upload` (used by
// `varlock-wrangler`) to abort with a build-output guard. Stage the built
// worker and assets into `dist/cloudflare` so Wrangler reads `wrangler.jsonc`.
function stageWranglerWorkerOutput(): AstroIntegration {
  return {
    hooks: {
      "astro:build:done": () => {
        const source = ".cloudflare/output/v1/workers/default";
        const target = "dist/cloudflare";
        if (!existsSync(source)) {
          return;
        }
        rmSync(target, { force: true, recursive: true });
        cpSync(source, target, { recursive: true });
        rmSync(".cloudflare/output", { force: true, recursive: true });
      },
    },
    name: "stage-wrangler-worker-output",
  };
}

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

export default defineConfig({
  adapter: cloudflare({
    imageService: "passthrough",
    prerenderEnvironment: "node",
  }),
  build: {
    format: "file",
    inlineStylesheets: "never",
  },
  experimental: {
    clientPrerender: true,
    collectionMetadata: true,
    collectionStorage: "chunked",
    contentIntellisense: true,
    incrementalBuild: true,
    parallelPrerender: true,
    svgOptimizer: svgoOptimizer(),
  },
  fetchFile: null,
  integrations: [varlockAstroIntegration(), stageWranglerWorkerOutput()],
  markdown: {
    syntaxHighlight: false,
  },
  output: "static",
  prefetch: {
    defaultStrategy: "hover",
    prefetchAll: true,
  },
  publicDir: "./static",
  scopedStyleStrategy: "where",
  session: false,
  site: "https://nyatinte.com",
  trailingSlash: "never",
  vite: {
    plugins: [zbSearchDevMiddleware(), logFrontmatterPlugin()],
  },
});
