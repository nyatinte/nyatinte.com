import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { compile } from "solid-marked/compiler";
import type { Plugin } from "vite";
import { transformArticleDirectives } from "./article-directives";

const MARKDOWN_FILE = /\.(md|mdx)$/u;
const MARKDOWN_PROXY = /\.(md|mdx)\.jsx$/u;

export function logMarkdownPlugin(): Array<Plugin> {
  return [
    {
      enforce: "pre",
      load(id) {
        if (id.includes("?") || !MARKDOWN_FILE.test(id)) {
          return null;
        }
        const base = basename(id);
        return `export { default } from './${base}.jsx';\nexport * from './${base}.jsx';`;
      },
      name: "nyatinte-log-markdown-proxy",
    },
    {
      async load(id) {
        if (!MARKDOWN_PROXY.test(id)) {
          return null;
        }
        const sourcePath = id.slice(0, -".jsx".length);
        const source = await readFile(sourcePath, "utf8");
        const { code, map } = compile(
          sourcePath,
          transformArticleDirectives(source, sourcePath),
        );
        return { code, map };
      },
      enforce: "pre",
      name: "nyatinte-log-markdown-compile",
      async resolveId(id, importer) {
        if (importer && MARKDOWN_PROXY.test(id)) {
          return join(dirname(importer), id);
        }
        return null;
      },
    },
  ];
}
