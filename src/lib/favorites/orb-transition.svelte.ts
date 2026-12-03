let activeSlug = $state<string | null>(null);
let activeToken = 0;

export function orbTransitionSlug(): string | null {
  return activeSlug;
}

export function setOrbTransitionSlug(slug: string | null): number {
  activeToken += 1;
  activeSlug = slug;
  return activeToken;
}

export function clearOrbTransitionSlug(token: number): void {
  if (activeToken === token) {
    activeSlug = null;
  }
}
