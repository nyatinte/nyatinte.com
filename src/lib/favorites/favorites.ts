export interface FavoriteLink {
  href: string;
  label: string;
}

export interface FavoriteImage {
  alt: string;
  height: number;
  src: string;
  width: number;
}

export interface FavoriteRecord {
  image: FavoriteImage;
  text: string;
  video: FavoriteLink;
}

export interface Favorite {
  comment: string;
  date: string;
  image: FavoriteImage;
  links: Array<FavoriteLink>;
  record?: FavoriteRecord;
  slug: string;
  title: string;
}

export const favorites: Array<Favorite> = [
  {
    comment: "人間の成長を感じられました。今日も今日とてポゴの時間だ！",
    date: "2026-12-02",
    image: {
      alt: "Pogostuckのプレイ画面",
      height: 1280,
      src: "/images/favorites/pogostuck.webp",
      width: 1280,
    },
    links: [
      {
        href: "https://store.steampowered.com/app/688130/Pogostuck_Rage_With_Your_Friends/",
        label: "Steam ストアページ",
      },
      {
        href: "/pogo",
        label: "このサイトのポゴのミニゲーム",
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
        label: "クリア動画（YouTube）",
      },
    },
    slug: "pogostuck",
    title: "Pogostuck: Rage With Your Friends",
  },
  {
    comment: "ぷるんとした食感が好き。",
    date: "2026-12-02",
    image: {
      alt: "ゼリーのイラスト",
      height: 960,
      src: "/images/favorites/jelly.svg",
      width: 1280,
    },
    links: [],
    slug: "jelly",
    title: "ゼリー",
  },
  {
    comment: "シンプルなうどんが好き。",
    date: "2026-12-02",
    image: {
      alt: "うどんのイラスト",
      height: 960,
      src: "/images/favorites/udon.svg",
      width: 1280,
    },
    links: [],
    slug: "udon",
    title: "うどん",
  },
  {
    comment: "スープまで飲み干すのが好き。",
    date: "2026-12-02",
    image: {
      alt: "ラーメンのイラスト",
      height: 960,
      src: "/images/favorites/ramen.svg",
      width: 1280,
    },
    links: [],
    slug: "ramen",
    title: "ラーメン",
  },
  {
    comment: "打鍵感のよいキーボードが好き。",
    date: "2026-12-02",
    image: {
      alt: "キーボードのイラスト",
      height: 960,
      src: "/images/favorites/keyboard.svg",
      width: 1280,
    },
    links: [],
    slug: "keyboard",
    title: "キーボード",
  },
  {
    comment: "ペンギンが好き。",
    date: "2026-12-02",
    image: {
      alt: "ペンギンのイラスト",
      height: 960,
      src: "/images/favorites/penguin.svg",
      width: 1280,
    },
    links: [],
    slug: "penguin",
    title: "ペンギン",
  },
];

export function getFavorite(slug: string): Favorite | undefined {
  return favorites.find((favorite) => favorite.slug === slug);
}
