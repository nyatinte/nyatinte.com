// 退場が終わるまで新ページを見せないため、入場より短くして待ちを抑える。
export const HOME_EXIT_DURATION = 280;

const AMBIENT_ANIMATIONS = ["cloud-drift", "aurora-drift"];

function ambientAnimations(root: HTMLElement) {
  return root
    .getAnimations({ subtree: true })
    .filter((animation): animation is CSSAnimation => {
      const { animationName } = animation as CSSAnimation;
      return (
        typeof animationName === "string" &&
        AMBIENT_ANIMATIONS.some((name) => animationName.endsWith(name))
      );
    });
}

function animationKey(animation: CSSAnimation) {
  const effect = animation.effect as KeyframeEffect | null;
  const target = effect?.target;
  return [
    animation.animationName,
    target?.classList.value,
    target?.parentElement?.classList.value,
    effect?.pseudoElement,
  ].join("|");
}

// View Transition のスナップショットはホームの背景と透過レイヤーを別々に合成し、
// レイヤーの下に新ページが二重写しで見えるため、実 DOM の複製を CSS アニメーションで退場させる。
export function startHomeExit(
  navigation: { complete: Promise<unknown> },
  duration = HOME_EXIT_DURATION,
): () => void {
  const home = document.querySelector<HTMLElement>(".home");
  if (!home) {
    return () => {};
  }
  const sourceAnimations = new Map(
    ambientAnimations(home).map((animation) => [
      animationKey(animation),
      animation,
    ]),
  );
  const clone = home.cloneNode(true) as HTMLElement;
  clone.removeAttribute("data-transition");
  clone.classList.add("home-exit");
  clone.setAttribute("aria-hidden", "true");
  clone.inert = true;
  // ホームがスクロールされていても、クリック時点の見え方をそのまま固定する。
  // 高さは .home 本来のままで、スクロール位置ぶん上にずらしてビューポートを覆う。
  clone.style.top = `${home.getBoundingClientRect().top}px`;
  clone.style.bottom = "auto";
  // Svelte が管理する .site の子にすると遷移時の更新で消されるため、body に置いて継承値を写す。
  const site = home.closest<HTMLElement>(".site");
  if (site) {
    clone.style.color = getComputedStyle(site).color;
    const orbitTurn = site.style.getPropertyValue("--orbit-turn");
    if (orbitTurn) {
      clone.style.setProperty("--orbit-turn", orbitTurn);
    }
  }
  document.body.insertBefore(clone, null);
  clone.dataset.transition = "out";
  for (const animation of ambientAnimations(clone)) {
    const source = sourceAnimations.get(animationKey(animation));
    if (source && source.currentTime !== null) {
      animation.currentTime = source.currentTime;
    }
  }

  let exitDone = false;
  let navigationDone = false;
  let cancelled = false;
  const remove = () => {
    clone.remove();
  };
  const finishIfReady = () => {
    if (!cancelled && exitDone && navigationDone) {
      remove();
    }
  };
  const cancel = () => {
    cancelled = true;
    remove();
  };
  setTimeout(() => {
    exitDone = true;
    finishIfReady();
  }, duration);
  void navigation.complete.then(() => {
    navigationDone = true;
    finishIfReady();
  }, cancel);
  return cancel;
}
