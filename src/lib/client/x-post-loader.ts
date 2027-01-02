import { type HomeTheme, readAppliedHomeTheme } from "../home-theme";

const widgetsUrl = "https://platform.twitter.com/widgets.js";

interface TwitterWidgets {
  events?: {
    bind: (
      event: "rendered",
      callback: (event: { target: HTMLElement }) => void,
    ) => void;
  };
  widgets?: { load: (element: HTMLElement) => Promise<void> };
}

interface XPost {
  blockquote: string;
  theme: HomeTheme;
  visible: boolean;
  wrapper: HTMLElement;
}

const boundScripts = new WeakSet<HTMLScriptElement>();

let eventsBound = false;

function readTheme(): HomeTheme {
  return (
    readAppliedHomeTheme() ??
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
  );
}

function readTwitterWidgets() {
  return (window as Window & { twttr?: TwitterWidgets }).twttr;
}

function release(wrapper: HTMLElement) {
  wrapper.style.minBlockSize = "auto";
}

function bindEvents(twttr: TwitterWidgets, posts: ReadonlyArray<XPost>) {
  if (eventsBound) {
    return;
  }
  eventsBound = true;
  twttr.events?.bind("rendered", (event) => {
    for (const post of posts) {
      if (post.wrapper.contains(event.target)) {
        release(post.wrapper);
      }
    }
  });
}

function loadWidgets(post: XPost, posts: ReadonlyArray<XPost>) {
  const twttr = readTwitterWidgets();
  if (twttr?.widgets) {
    bindEvents(twttr, posts);
    void twttr.widgets.load(post.wrapper);
    return;
  }
  const existing = document.querySelector<HTMLScriptElement>(
    `script[src="${widgetsUrl}"]`,
  );
  if (existing?.dataset.state === "error") {
    release(post.wrapper);
    return;
  }
  const script = existing ?? document.createElement("script");
  if (!existing) {
    script.async = true;
    script.src = widgetsUrl;
    document.head.insertAdjacentElement("beforeend", script);
  }
  if (boundScripts.has(script)) {
    return;
  }
  boundScripts.add(script);
  script.addEventListener("load", () => {
    const loaded = readTwitterWidgets();
    if (loaded?.widgets) {
      bindEvents(loaded, posts);
      return;
    }
    for (const candidate of posts) {
      release(candidate.wrapper);
    }
  });
  script.addEventListener("error", () => {
    script.dataset.state = "error";
    for (const candidate of posts) {
      release(candidate.wrapper);
    }
  });
}

function applyTheme(post: XPost) {
  const container = post.wrapper.firstElementChild;
  if (!container) {
    return;
  }
  container.innerHTML = post.blockquote;
  const blockquote = container.querySelector("blockquote");
  if (!blockquote) {
    return;
  }
  blockquote.classList.add("twitter-tweet");
  blockquote.dataset.theme = post.theme;
}

export function startXPostEmbeds() {
  const wrappers = [
    ...document.querySelectorAll<HTMLElement>(".x-post"),
  ].filter((wrapper) => wrapper.querySelector("blockquote") !== null);
  if (wrappers.length === 0) {
    return;
  }
  const posts: Array<XPost> = wrappers.map((wrapper) => ({
    blockquote: wrapper.querySelector("blockquote")?.outerHTML ?? "",
    theme: readTheme(),
    visible: false,
    wrapper,
  }));

  const intersection = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue;
        }
        intersection.unobserve(entry.target);
        const post = posts.find(
          (candidate) => candidate.wrapper === entry.target,
        );
        if (!post) {
          continue;
        }
        post.visible = true;
        applyTheme(post);
        loadWidgets(post, posts);
      }
    },
    { rootMargin: "400px 0px" },
  );
  for (const post of posts) {
    intersection.observe(post.wrapper);
  }

  const themeObserver = new MutationObserver(() => {
    const next = readTheme();
    for (const post of posts) {
      if (post.theme === next) {
        continue;
      }
      if (post.visible) {
        post.wrapper.style.minBlockSize = `${post.wrapper.offsetHeight}px`;
      }
      post.theme = next;
      if (post.visible) {
        applyTheme(post);
        loadWidgets(post, posts);
      }
    }
  });
  themeObserver.observe(document.documentElement, {
    attributeFilter: ["data-home-theme"],
    attributes: true,
  });
}
