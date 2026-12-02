export type FavoriteVariant = "a" | "b" | "c";

export function parseFavoriteVariant(raw: string | null): FavoriteVariant {
  return raw === "b" || raw === "c" ? raw : "a";
}

export function favoriteHref(path: string, variant: FavoriteVariant): string {
  return variant === "a" ? path : `${path}?variant=${variant}`;
}
