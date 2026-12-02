export type FavoriteVariant = "b" | "c";

export function parseFavoriteVariant(raw: string | null): FavoriteVariant {
  return raw === "c" ? "c" : "b";
}

export function favoriteHref(path: string, variant: FavoriteVariant): string {
  return variant === "c" ? `${path}?variant=c` : path;
}
