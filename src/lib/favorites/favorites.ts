import z from "zod/v4";

const favoriteImageSchema = z.object({
  alt: z.string().min(1),
  height: z.number().int().positive(),
  src: z.string().min(1),
  width: z.number().int().positive(),
});

const favoriteLinkSchema = z.object({
  href: z.string().min(1),
  label: z.string().min(1),
  thumbnail: favoriteImageSchema.optional(),
});

const favoriteRecordSchema = z.object({
  image: favoriteImageSchema,
  text: z.string().min(1),
  video: favoriteLinkSchema,
});

const imageCreditSchema = z.object({
  notice: z.string().min(1),
  sourceUrl: z.url(),
});

const galleryImageSchema = favoriteImageSchema.extend({
  caption: z.string().min(1).optional(),
  credit: imageCreditSchema.optional(),
});

const favoriteSectionSchema = z.object({
  gallery: z.array(galleryImageSchema).optional(),
  heading: z.string().min(1),
  lines: z.array(z.string().min(1)).optional(),
  links: z.array(favoriteLinkSchema).optional(),
});

const favoriteSchema = z.object({
  date: z.string().min(1),
  gallery: z.array(galleryImageSchema).optional(),
  image: favoriteImageSchema,
  lines: z.array(z.string().min(1)).optional(),
  links: z.array(favoriteLinkSchema).optional(),
  record: favoriteRecordSchema.optional(),
  sections: z.array(favoriteSectionSchema).optional(),
  slug: z.string().min(1),
  title: z.string().min(1),
});

const favoritesSchema = z.array(favoriteSchema);

export type FavoriteLink = z.infer<typeof favoriteLinkSchema>;
export type FavoriteImage = z.infer<typeof favoriteImageSchema>;
export type GalleryImage = z.infer<typeof galleryImageSchema>;
export type FavoriteSection = z.infer<typeof favoriteSectionSchema>;
export type Favorite = z.infer<typeof favoriteSchema>;

export const favorites: Array<Favorite> = favoritesSchema.parse([
  {
    date: "2026-12-02",
    image: {
      alt: "Pogostuckのプレイ画面",
      height: 1280,
      src: "/images/favorites/pogostuck.webp",
      width: 1280,
    },
    lines: ["人間の成長を感じられました。今日も今日とてポゴの時間だ！"],
    links: [
      {
        href: "/pogo",
        label: "ブラウザでポゴする",
      },
      {
        href: "https://store.steampowered.com/app/688130/Pogostuck_Rage_With_Your_Friends/",
        label: "Steam ストアページ",
      },
    ],
    record: {
      image: {
        alt: "Pogostuck で Pogo Legend #974 を達成した画面",
        height: 720,
        src: "/images/favorites/pogo-legend-974.webp",
        width: 1280,
      },
      text: "Pogo Legend #974 達成（2026-12-16）",
      video: {
        href: "https://www.youtube.com/watch?v=mYWFdFBTRBI",
        label:
          "Pogostuck Legend 試験 合格 #974 — にちんてクリエイティブ（YouTube）",
      },
    },
    slug: "pogostuck",
    title: "Pogostuck: Rage With Your Friends",
  },
  {
    date: "2026-12-06",
    image: {
      alt: "フロムゲーの仮イラスト",
      height: 960,
      src: "/images/favorites/fromsoftware.svg",
      width: 1280,
    },
    sections: [
      {
        gallery: [
          {
            alt: "ELDEN RING のスクリーンショット",
            credit: {
              notice:
                "©BANDAI NAMCO Entertainment Inc. / ©2022 FromSoftware, Inc.",
              sourceUrl: "https://store.steampowered.com/app/1245620/",
            },
            height: 720,
            src: "/images/favorites/elden-ring.webp",
            width: 1280,
          },
        ],
        heading: "ELDEN RING",
        links: [
          {
            href: "https://youtu.be/dZXQQgKW5hE",
            label: "【ELDEN RING】約束の王、ラダーン ほぼノーダメ…",
            thumbnail: {
              alt: "【ELDEN RING】約束の王、ラダーン ほぼノーダメ…",
              height: 720,
              src: "/images/favorites/elden-ring-radahn.webp",
              width: 1280,
            },
          },
        ],
      },
      {
        gallery: [
          {
            alt: "SEKIRO のスクリーンショット",
            credit: {
              notice: "©2019 FromSoftware, Inc.",
              sourceUrl: "https://store.steampowered.com/app/814380/",
            },
            height: 720,
            src: "/images/favorites/sekiro.webp",
            width: 1280,
          },
        ],
        heading: "SEKIRO",
        lines: ["攻め力1縛りで遊んだりしてる"],
      },
      {
        gallery: [
          {
            alt: "Bloodborne のスクリーンショット",
            credit: {
              notice:
                "©2015 Sony Interactive Entertainment Inc. Developed by FromSoftware, Inc.",
              sourceUrl: "https://www.playstation.com/ja-jp/games/bloodborne/",
            },
            height: 720,
            src: "/images/favorites/bloodborne-1.webp",
            width: 1280,
          },
          {
            alt: "Bloodborne のスクリーンショット",
            credit: {
              notice:
                "©2015 Sony Interactive Entertainment Inc. Developed by FromSoftware, Inc.",
              sourceUrl: "https://www.playstation.com/ja-jp/games/bloodborne/",
            },
            height: 720,
            src: "/images/favorites/bloodborne-2.webp",
            width: 1280,
          },
          {
            alt: "Bloodborne のスクリーンショット",
            credit: {
              notice:
                "©2015 Sony Interactive Entertainment Inc. Developed by FromSoftware, Inc.",
              sourceUrl: "https://www.playstation.com/ja-jp/games/bloodborne/",
            },
            height: 720,
            src: "/images/favorites/bloodborne-3.webp",
            width: 1280,
          },
        ],
        heading: "Bloodborne",
      },
    ],
    slug: "fromsoftware",
    title: "フロムゲー",
  },
  {
    date: "2026-12-06",
    image: {
      alt: "Apple の仮イラスト",
      height: 960,
      src: "/images/favorites/apple.svg",
      width: 1280,
    },
    sections: [
      {
        gallery: [
          {
            alt: "iPhone 17",
            caption: "iPhone 17",
            credit: {
              notice: "© Apple Inc.",
              sourceUrl:
                "https://www.apple.com/newsroom/2025/09/apple-debuts-iphone-17/",
            },
            height: 1792,
            src: "/images/favorites/apple-iphone-17.webp",
            width: 1280,
          },
          {
            alt: "MacBook Air 15インチ（M5・32GB）",
            caption: "MacBook Air 15インチ（M5・32GB）",
            credit: {
              notice: "© Apple Inc.",
              sourceUrl:
                "https://www.apple.com/newsroom/2026/03/apple-introduces-the-new-macbook-air-with-m5/",
            },
            height: 854,
            src: "/images/favorites/apple-macbook-air-m5.webp",
            width: 1280,
          },
          {
            alt: "iPad mini",
            caption: "iPad mini",
            credit: {
              notice: "© Apple Inc.",
              sourceUrl:
                "https://www.apple.com/newsroom/2024/10/apple-introduces-powerful-new-ipad-mini-built-for-apple-intelligence/",
            },
            height: 853,
            src: "/images/favorites/apple-ipad-mini.webp",
            width: 1280,
          },
          {
            alt: "AirPods Pro 3",
            caption: "AirPods Pro 3",
            credit: {
              notice: "© Apple Inc.",
              sourceUrl:
                "https://www.apple.com/newsroom/2025/09/introducing-airpods-pro-3-the-ultimate-audio-experience/",
            },
            height: 1280,
            src: "/images/favorites/apple-airpods-pro-3.webp",
            width: 1280,
          },
        ],
        heading: "今使っているもの",
      },
      {
        heading: "好きなところ",
        lines: ["デザインや質感"],
      },
      {
        heading: "会社として",
        lines: ["プロダクトへのこだわり"],
      },
      {
        heading: "これまで使ってきたもの",
        lines: [
          "iPhone 7（シルバー）→ iPhone 12 mini（パープル）→ iPhone 17",
          "MacBook Pro 13インチ（2017か2018、シルバー、Intel）",
          "iPad 10.2インチ（ゴールド）",
        ],
      },
    ],
    slug: "apple",
    title: "Apple",
  },
  {
    date: "2026-12-06",
    image: {
      alt: "キーボードのイラスト",
      height: 960,
      src: "/images/favorites/keyboard.svg",
      width: 1280,
    },
    lines: [
      "今はJiffy75使ってる",
      "Lucky65 V2にAkko PenguinやKeyGeak Penguinのペンギンカスタムキーボードしてる",
      "ゲームするのでホールエフェクトも好き FUN60 Ultraを魔改造してる",
    ],
    slug: "keyboard",
    title: "キーボード",
  },
  {
    date: "2026-12-06",
    gallery: [
      {
        alt: "アフリカペンギンの写真",
        height: 1440,
        src: "/images/favorites/penguin-african.webp",
        width: 1440,
      },
      {
        alt: "マゼランペンギンの写真",
        height: 1440,
        src: "/images/favorites/penguin-magellanic.webp",
        width: 1440,
      },
    ],
    image: {
      alt: "アフリカペンギンの写真",
      height: 1440,
      src: "/images/favorites/penguin-african.webp",
      width: 1440,
    },
    lines: ["ペンギンは好きです"],
    slug: "penguin",
    title: "ペンギン",
  },
  {
    date: "2026-12-06",
    image: {
      alt: "ラーメンのイラスト",
      height: 960,
      src: "/images/favorites/ramen.svg",
      width: 1280,
    },
    lines: ["地元のラーメン屋が好き"],
    sections: [
      {
        heading: "推し",
        links: [
          {
            href: "https://tabelog.com/kanagawa/A1401/A140307/14075882/",
            label: "川の先の上",
          },
        ],
      },
    ],
    slug: "ramen",
    title: "ラーメン",
  },
  {
    date: "2026-12-06",
    image: {
      alt: "うどんのイラスト",
      height: 960,
      src: "/images/favorites/udon.svg",
      width: 1280,
    },
    lines: ["シンプルなうどんが好き。", "ヒガシマルのうどんスープが大好き"],
    slug: "udon",
    title: "うどん",
  },
  {
    date: "2026-12-06",
    image: {
      alt: "インディーゲームの仮イラスト",
      height: 960,
      src: "/images/favorites/indie-games.svg",
      width: 1280,
    },
    links: [
      {
        href: "https://steamcommunity.com/id/nyatinte",
        label: "Steam",
      },
    ],
    slug: "indie-games",
    title: "インディーゲーム",
  },
  {
    date: "2026-12-06",
    image: {
      alt: "ゼリーのイラスト",
      height: 960,
      src: "/images/favorites/jelly.svg",
      width: 1280,
    },
    lines: ["うまいから好き"],
    sections: [
      {
        heading: "推し",
        lines: ["こんにゃくゼリーとかが推し"],
      },
    ],
    slug: "jelly",
    title: "ゼリー",
  },
]);

export function getFavorite(slug: string): Favorite | undefined {
  return favorites.find((favorite) => favorite.slug === slug);
}
