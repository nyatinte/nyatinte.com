import cloudflare from "@astrojs/cloudflare";
import varlockAstroIntegration from "@varlock/astro-integration";
import { defineConfig, svgoOptimizer } from "astro/config";
import type { Plugin } from "vite";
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
  integrations: [varlockAstroIntegration()],
  markdown: {
    syntaxHighlight: false,
  },
  output: "static",
  publicDir: "./static",
  scopedStyleStrategy: "where",
  session: false,
  site: "https://nyatinte.com",
  trailingSlash: "never",
  vite: {
    plugins: [zbSearchDevMiddleware(), logFrontmatterPlugin()],
  },
});
