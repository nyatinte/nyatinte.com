import type { WorkInput } from "../works";

export const prw: WorkInput = {
  categories: ["CLI", "OSS"],
  date: "2026-03-04",
  description: [
    [
      "pnpm workspace のなかで、どのパッケージのどのスクリプトを実行するか迷わないための CLI です。",
    ],
    [
      "追加の設定なしで package.json のワークスペースとスクリプトを読み取り、ファジー検索で絞り込んで実行できます。よく使うものは履歴順に上へ出るので、二度目からは数打鍵で済みます。",
    ],
    ["TypeScript と Node.js だけで動き、npm からインストールできます。"],
  ],
  image: {
    alt: "prw のパッケージ選択ターミナル画面",
    animatedSrc: "/images/works/prw-animated.webp",
    height: 540,
    position: "left top",
    src: "/images/works/prw.webp",
    width: 960,
  },
  links: [
    {
      href: "https://www.npmjs.com/package/@nyatinte/prw",
      icon: "npm",
      label: "npm",
    },
    {
      href: "https://github.com/nyatinte/prw",
      icon: "github",
      label: "GitHub",
    },
  ],
  repo: {
    description: "Interactive CLI for running scripts across pnpm workspaces",
    language: "TypeScript",
    license: "MIT",
    name: "prw",
    owner: "nyatinte",
    stars: 1,
    url: "https://github.com/nyatinte/prw",
  },
  slug: "prw",
  stack: ["TypeScript", "Node.js", "pnpm", "npm"],
  status: "公開中",
  summary:
    "pnpm workspace のパッケージとスクリプトを対話的に選んで実行する CLI",
  title: "prw",
  year: "2026",
};
