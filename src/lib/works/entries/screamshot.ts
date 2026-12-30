import type { WorkInput } from "../works";

export const screamshot: WorkInput = {
  categories: ["macOS App"],
  date: "2026-12-30",
  description: [
    [
      "スクリーンショットを撮ったあとの「ちょっとした手直し」を、一画面で終わらせるための macOS ツールです。",
    ],
    [
      "撮影、注釈、ぼかし、OCR、QR コードの読み取り、背景を切り抜いてステッカーにする加工までを同じ画面にまとめました。",
    ],
    [
      "実装には ",
      {
        href: "/log/bloodlang-timeline",
        label: "Anomaly が開発している新言語 Blood",
      },
      " を使っています。Blood の動向は",
      { href: "/log/bloodlang-timeline", label: "ログ" },
      "にまとめました。",
    ],
  ],
  image: {
    alt: "Screamshot のトップビジュアル",
    height: 520,
    src: "/images/works/screamshot.webp",
    width: 1280,
  },
  links: [
    {
      href: "https://github.com/nyatinte/screamshot",
      icon: "github",
      label: "GitHub",
    },
    {
      href: "https://github.com/nyatinte/screamshot/releases/latest",
      icon: "download",
      label: "Releases",
    },
    {
      href: "https://x.com/nyatinte/status/2137388403176198581",
      icon: "x",
      label: "X のポスト",
    },
    { href: "/log/bloodlang-timeline", icon: "log", label: "関連ログ" },
  ],
  repo: {
    description: "macOS screenshot & annotation tool written in Blood",
    language: "Blood / Objective-C",
    license: "MIT",
    name: "screamshot",
    owner: "nyatinte",
    url: "https://github.com/nyatinte/screamshot",
  },
  slug: "screamshot",
  stack: ["Blood", "Objective-C", "macOS 15.2+"],
  status: "公開中",
  summary:
    "よすぎて叫ぶ、スクショツール。macOS のスクリーンショット＆注釈ツール",
  title: "screamshot",
  year: "2026",
};
