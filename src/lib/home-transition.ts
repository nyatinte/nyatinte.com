export function homeTransitionDirection(
  from: string,
  to: string,
): "in" | "out" | null {
  if (from === "/" && to !== "" && to !== "/") {
    return "out";
  }
  if (to === "/" && from !== "" && from !== "/") {
    return "in";
  }
  return null;
}

let currentHomeTransitionToken = 0;

export function beginHomeTransition(): number {
  currentHomeTransitionToken += 1;
  return currentHomeTransitionToken;
}

export function isLatestHomeTransition(token: number): boolean {
  return currentHomeTransitionToken === token;
}

// Svelte scopes @keyframes names, so match the suffix of the animation name.
const HOME_ENTER_ANIMATION_SUFFIXES = ["scene-in", "detail-in"];

function isHomeEnterAnimation(animation: Animation): boolean {
  const name = (animation as CSSAnimation).animationName;
  return (
    typeof name === "string" &&
    HOME_ENTER_ANIMATION_SUFFIXES.some((suffix) => name.endsWith(suffix))
  );
}

export async function waitForHomeEnterAnimations(
  root: HTMLElement,
): Promise<void> {
  const animations = root
    .getAnimations({ subtree: true })
    .filter(isHomeEnterAnimation);
  await Promise.allSettled(animations.map((animation) => animation.finished));
}
