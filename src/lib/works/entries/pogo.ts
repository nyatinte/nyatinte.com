import type { Work } from "../works";

export const pogo: Work = {
  categories: ["Web Game"],
  date: "2026-11-01",
  description: [
    [
      "Pogostuck に触発されて作った、ブラウザで遊べるポゴホッピングゲームです。",
    ],
    [
      "物理エンジンは Rust で書き、Wasm にビルドしてブラウザで動かしています。描画は WebGPU と WebGL を切り替え、壁を蹴って上へ上へと登っていきます。",
    ],
    [
      "物理の調整と地形の設計は",
      { href: "/slides/pogostuck", label: "スライド" },
      "にまとめました。",
    ],
  ],
  image: {
    alt: "ポゴのゲームプレイ画面",
    animatedSrc: "/images/works/pogo-animated.webp",
    height: 800,
    src: "/images/works/pogo.webp",
    width: 1280,
  },
  links: [
    { href: "/pogo", icon: "play", label: "遊んでみる", reload: true },
    {
      href: "https://github.com/nyatinte/nyatinte.com",
      icon: "github",
      label: "GitHub",
    },
    {
      href: "/slides/pogostuck",
      icon: "slide",
      label: "関連スライド",
      reload: true,
    },
  ],
  repo: {
    description:
      "nyatinte.com — Rust (Wasm) 物理エンジンと描画を収めたリポジトリ",
    language: "Rust / TypeScript",
    license: "MIT",
    name: "nyatinte.com",
    owner: "nyatinte",
    url: "https://github.com/nyatinte/nyatinte.com",
  },
  slide: {
    description:
      "Pogostuck を1年やって Pogo Legend になった話と、Web 画面でポゴる話",
    href: "/slides/pogostuck",
    image: {
      alt: "ポゴで遊ぼう のスライド表紙",
      height: 630,
      src: "/slides/pogostuck/og.png",
      width: 1200,
    },
    title: "ポゴで遊ぼう",
  },
  slug: "pogo",
  stack: [
    "SvelteKit",
    "Svelte 5",
    "TypeScript",
    "Rust (Wasm)",
    "Rapier 2D",
    "WebGPU",
  ],
  status: "公開中",
  summary: "ブラウザで遊べる Pogostuck 風のポゴホッピングゲーム",
  title: "ポゴ",
  year: "2026",
};
