// HTML の仕様では、ページ内リンクの移動は click と同じタスクで始まるため、次のタスクで戻してよい。
export function smoothAnchorScroll() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  const { style } = document.documentElement;
  style.scrollBehavior = "smooth";
  setTimeout(() => style.removeProperty("scroll-behavior"));
}
