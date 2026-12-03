const trailingSlash = /\/$/u;
const favoritesPath = "/favorites";
const favoritePath = /^\/favorites\/([a-z0-9]+(?:-[a-z0-9]+)*)$/u;

function normalizePath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(trailingSlash, "") : pathname;
}

function favoriteSlugFromPath(pathname: string): string | null {
  return favoritePath.exec(pathname)?.[1] ?? null;
}

export function favoriteTransitionSlug(
  from: string,
  to: string,
): string | null {
  const normalizedFrom = normalizePath(from);
  const normalizedTo = normalizePath(to);

  if (normalizedFrom === favoritesPath) {
    return favoriteSlugFromPath(normalizedTo);
  }

  if (normalizedTo === favoritesPath) {
    return favoriteSlugFromPath(normalizedFrom);
  }

  return null;
}

export function favoriteOrbTransitionName(slug: string): string {
  return `favorite-orb-${slug}`;
}

export function bubbleOrbTransitionName(
  slug: string,
  activeSlug: string | null,
  atRest: boolean,
): string | undefined {
  if (!atRest || slug !== activeSlug) {
    return undefined;
  }

  return favoriteOrbTransitionName(slug);
}
