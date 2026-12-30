const trailingSlash = /\/$/u;
const worksPath = "/works";
const workPath = /^\/works\/([a-z0-9]+(?:-[a-z0-9]+)*)$/u;

export const workFrameTransitionName = "work-frame";
export const workTitleTransitionName = "work-title";
export const workCatalogTransitionName = "work-catalog";

function normalizePath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(trailingSlash, "") : pathname;
}

function workSlugFromPath(pathname: string): string | null {
  return workPath.exec(pathname)?.[1] ?? null;
}

export function worksTransitionSlug(from: string, to: string): string | null {
  const normalizedFrom = normalizePath(from);
  const normalizedTo = normalizePath(to);

  if (normalizedFrom === worksPath) {
    return workSlugFromPath(normalizedTo);
  }

  if (normalizedTo === worksPath) {
    return workSlugFromPath(normalizedFrom);
  }

  return null;
}
