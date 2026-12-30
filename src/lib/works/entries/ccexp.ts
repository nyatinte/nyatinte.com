import type { WorkInput } from "../works";

export const ccexp: WorkInput = {
  categories: ["CLI", "OSS"],
  date: "2025-06-30",
  description: [
    [
      "Claude Code を使い込むほど、プロジェクトごとの CLAUDE.md やスラッシュコマンドの定義は増えていきます。ccexp は、それらを探して眺めるためだけの小さな CLI です。",
    ],
    [
      "起動すると、カレントディレクトリから設定ファイルとコマンド定義を自動で検出し、左に一覧、右にプレビューを並べた分割ペインで表示します。エディタを開かずに中身を確かめられるので、どのプロジェクトに何を書いたかを見失いません。",
    ],
    ["React Ink で作ったターミナル UI のまま npm で公開しています。"],
  ],
  image: {
    alt: "ccexp の分割ペインターミナル画面",
    height: 800,
    position: "left top",
    src: "/images/works/ccexp.webp",
    width: 1280,
  },
  links: [
    {
      href: "https://www.npmjs.com/package/ccexp",
      icon: "npm",
      label: "npm",
    },
    {
      href: "https://github.com/nyatinte/ccexp",
      icon: "github",
      label: "GitHub",
    },
  ],
  repo: {
    description:
      "Interactive terminal interface for discovering, previewing, and managing Claude Code configuration files and slash commands.",
    language: "TypeScript",
    license: "MIT",
    name: "ccexp",
    owner: "nyatinte",
    stars: 270,
    url: "https://github.com/nyatinte/ccexp",
  },
  slug: "ccexp",
  stack: ["TypeScript", "React Ink", "Node.js", "npm"],
  status: "アーカイブ",
  summary:
    "Claude Code の設定ファイルとスラッシュコマンドを探して眺めるターミナル UI",
  title: "ccexp",
  year: "2025",
};
