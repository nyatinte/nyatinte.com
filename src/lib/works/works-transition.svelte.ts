let activeSlug = $state<string | null>(null);
let activeToken = 0;

export function worksTransitionSlugState(): string | null {
  return activeSlug;
}

export function setWorksTransitionSlug(slug: string | null): number {
  activeToken += 1;
  activeSlug = slug;
  return activeToken;
}

export function clearWorksTransitionSlug(token: number): boolean {
  if (activeToken === token) {
    activeSlug = null;
    return true;
  }
  return false;
}
