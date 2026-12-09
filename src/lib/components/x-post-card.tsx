import { createSignal, onSettled, Show } from "solid-js";
import { type HomeTheme, readAppliedHomeTheme } from "../home-theme";
import "./x-post-card.css";

const widgetsUrl = "https://platform.twitter.com/widgets.js";

type TwitterWidgets = {
  events?: {
    bind: (
      event: "rendered",
      callback: (event: { target: HTMLElement }) => void,
    ) => void;
  };
  widgets?: { load: (element: HTMLElement) => Promise<void> };
};

function readTwitterWidgets() {
  return (window as Window & { twttr?: TwitterWidgets }).twttr;
}

function readTheme(): HomeTheme {
  return (
    readAppliedHomeTheme() ??
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
  );
}

export function XPostCard(props: { href: string; text?: string }) {
  const [theme, setTheme] = createSignal<HomeTheme | null>(null);
  const [minBlockSize, setMinBlockSize] = createSignal<string>();
  const [wrapper, setWrapper] = createSignal<HTMLDivElement>();
  let eventsBound = false;

  function bindEvents(twttr: TwitterWidgets) {
    if (eventsBound) {
      return;
    }
    eventsBound = true;
    twttr.events?.bind("rendered", (event) => {
      if (wrapper()?.contains(event.target)) {
        setMinBlockSize("auto");
      }
    });
  }

  function loadWidgets() {
    const element = wrapper();
    if (!element) {
      return;
    }
    const twttr = readTwitterWidgets();
    if (twttr?.widgets) {
      bindEvents(twttr);
      void twttr.widgets.load(element);
      return;
    }
    if (document.querySelector(`script[src="${widgetsUrl}"]`)) {
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = widgetsUrl;
    script.addEventListener("load", () => {
      const loaded = readTwitterWidgets();
      if (loaded) {
        bindEvents(loaded);
      }
    });
    script.addEventListener("error", () => {
      setMinBlockSize("auto");
    });
    document.head.insertAdjacentElement("beforeend", script);
  }

  onSettled(() => {
    setTheme(readTheme());
    const observer = new MutationObserver(() => {
      const next = readTheme();
      if (next === theme()) {
        return;
      }
      const element = wrapper();
      if (element) {
        setMinBlockSize(`${element.offsetHeight}px`);
      }
      setTheme(next);
      queueMicrotask(loadWidgets);
    });
    observer.observe(document.documentElement, {
      attributeFilter: ["data-home-theme"],
      attributes: true,
    });
    const element = wrapper();
    const visibility = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return;
        }
        visibility.disconnect();
        loadWidgets();
      },
      { rootMargin: "600px" },
    );
    if (element) {
      visibility.observe(element);
    }
    return () => {
      observer.disconnect();
      visibility.disconnect();
    };
  });

  return (
    <div
      class="x-post"
      ref={setWrapper}
      style={
        minBlockSize() === undefined
          ? undefined
          : { "min-block-size": minBlockSize() }
      }
    >
      <Show keyed when={theme() ?? "initial"}>
        {(current) => (
          <div>
            <blockquote
              class="twitter-tweet"
              data-theme={current === "initial" ? undefined : current}
            >
              {props.text}
              <a href={props.href}>{props.href}</a>
            </blockquote>
          </div>
        )}
      </Show>
    </div>
  );
}
