let activeSlug = $state<string | null>(null);
let activeToken = 0;

export function photoTransitionSlug(): string | null {
  return activeSlug;
}

export function setPhotoTransitionSlug(slug: string | null): number {
  activeToken += 1;
  activeSlug = slug;
  return activeToken;
}

export function clearPhotoTransitionSlug(token: number): void {
  if (activeToken === token) {
    activeSlug = null;
  }
}
