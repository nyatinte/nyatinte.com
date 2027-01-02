import { onPageLoad } from "./page-lifecycle";

// X の widgets.js は読み込み後に埋め込みの高さを変えるため、実際の高さで数えると読み込みのたびに線が前後する
const assumedPostHeight = 600;

function updateProgress(header: HTMLElement) {
  const { clientHeight, scrollHeight } = document.documentElement;
  let read = window.scrollY;
  let total = scrollHeight - clientHeight;
  for (const post of document.querySelectorAll<HTMLElement>(".x-post")) {
    const { height, top } = post.getBoundingClientRect();
    const passed = Math.min(Math.max(-top / height, 0), 1);
    read += passed * (assumedPostHeight - height);
    total += assumedPostHeight - height;
  }
  header.style.setProperty(
    "--reading-progress",
    String(Math.min(read / total, 1)),
  );
}

function bindArticleMiniHeader() {
  const header = document.querySelector<HTMLElement>(".mini-header");
  const heading = document.querySelector<HTMLElement>(".article-header h1");
  if (!header || !heading) {
    return;
  }
  const update = () => updateProgress(header);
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
    update();
  });
  observer.observe(heading);
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  return () => {
    observer.disconnect();
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
  };
}

export function startArticleMiniHeader() {
  onPageLoad(bindArticleMiniHeader);
}
