import type { WorkInput } from "../works";

export const waddly: WorkInput = {
  categories: ["macOS App"],
  date: "2026-09-29",
  description: [
    [
      "Waddly は、写真から作ったペットが macOS のデスクトップに住みつくアプリです。ペットは呼吸し、まばたきし、ときどき居眠りしながら、キーボード入力に反応します。",
    ],
    [
      "写真からスプライトシートを生成し、打鍵に合わせて動きを切り替えます。入力内容そのものは保存しない設計で、何を打ったかではなく、打っている気配だけに反応します。",
    ],
    ["Homebrew cask と DMG で配布しています。macOS 14 以降で動きます。"],
  ],
  image: {
    alt: "Waddly でペットがキーボード入力に反応する画面",
    animatedSrc: "/images/works/waddly-animated.webp",
    height: 647,
    src: "/images/works/waddly.webp",
    width: 1000,
  },
  links: [
    {
      href: "https://github.com/nyatinte/Waddly",
      icon: "github",
      label: "GitHub",
    },
    {
      href: "https://github.com/nyatinte/Waddly/releases/latest",
      icon: "download",
      label: "Releases",
    },
  ],
  reading: "ワドリー",
  repo: {
    description:
      "A macOS desktop pet that types along with you. Make your own pet from a photo.",
    language: "Swift",
    license: "MIT",
    name: "Waddly",
    owner: "nyatinte",
    stars: 2,
    url: "https://github.com/nyatinte/Waddly",
  },
  slug: "waddly",
  stack: ["Swift", "AppKit", "macOS 14+"],
  status: "公開中",
  summary:
    "写真から作ったペットがキーボード入力に反応する macOS デスクトップペット",
  title: "Waddly",
  year: "2026",
};
