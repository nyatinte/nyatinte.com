import { onPageLoad } from "./page-lifecycle";

function bindArticleMiniHeader() {
  const header = document.querySelector<HTMLElement>(".mini-header");
  const heading = document.querySelector<HTMLElement>(".article-header h1");
  if (!header || !heading) {
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    const visible =
      entry !== undefined &&
      !entry.isIntersecting &&
      entry.boundingClientRect.top < 0;
    if (visible) {
      header.setAttribute("data-visible", "");
    } else {
      header.removeAttribute("data-visible");
    }
    header.inert = !visible;
  });
  observer.observe(heading);
  return () => observer.disconnect();
}

export function startArticleMiniHeader() {
  onPageLoad(bindArticleMiniHeader);
}
