import type { Work } from "../works";

export const nyatinteCom: Work = {
  categories: ["Site"],
  date: "2026-12-30",
  description: [
    [
      "このサイトそのものです。ログ、検索、スライド、好きなもの、ポゴ、MCP を、ひとつの静かな世界観に収めています。",
    ],
    [
      "SvelteKit と Svelte 5、Cloudflare Workers で構成し、記事は Markdown を mdsvex で変換しています。テーマはライトとダークを oklch のパレットで揃えました。",
    ],
    [
      "作ったもの、書いたこと、遊べるものを、ひとつの場所から辿れるようにしています。",
    ],
  ],
  image: {
    alt: "nyatinte.com のトップページ",
    height: 800,
    src: "/images/works/nyatinte-com.webp",
    width: 1280,
  },
  links: [
    {
      href: "https://github.com/nyatinte/nyatinte.com",
      icon: "github",
      label: "GitHub",
    },
  ],
  repo: {
    description:
      "Personal site for nyatinte.com with a public log and a protected MCP API.",
    language: "Svelte / TypeScript",
    license: "MIT",
    name: "nyatinte.com",
    owner: "nyatinte",
    url: "https://github.com/nyatinte/nyatinte.com",
  },
  slug: "nyatinte-com",
  stack: [
    "SvelteKit",
    "Svelte 5",
    "TypeScript",
    "Vite+",
    "Cloudflare Workers",
    "mdsvex",
  ],
  status: "公開中",
  summary: "この個人サイト",
  title: "nyatinte.com",
  year: "2025–2026",
};
