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

export interface Favorite {
  comment: string;
  date: string;
  image?: FavoriteImage;
  links: Array<FavoriteLink>;
  slug: string;
  title: string;
}

export const favorites: Array<Favorite> = [
  {
    comment: "人間の成長を感じられました。今日も今日とてポゴの時間だ！",
    date: "2026-12-02",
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
    slug: "pogostuck",
    title: "Pogostuck: Rage With Your Friends",
  },
];

export function getFavorite(slug: string): Favorite | undefined {
  return favorites.find((favorite) => favorite.slug === slug);
}
