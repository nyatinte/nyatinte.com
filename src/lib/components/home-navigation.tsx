import { useLocation } from "@solidjs/router";
import github from "@tabler/icons/outline/brand-github.svg?url";
import x from "@tabler/icons/outline/brand-x.svg?url";
import house from "@tabler/icons/outline/home.svg?url";
import moonIcon from "@tabler/icons/outline/moon.svg?url";
import notebook from "@tabler/icons/outline/notebook.svg?url";
import sunIcon from "@tabler/icons/outline/sun.svg?url";
import { createMemo } from "solid-js";
import "./home-navigation.css";

export function HomeNavigation(props: { toggleTheme: () => void }) {
  const location = useLocation();
  const isHome = createMemo(() => location.pathname === "/");
  const isLogIndex = createMemo(
    () => location.pathname === "/log" || location.pathname === "/log/",
  );
  const isLogArticle = createMemo(
    () => location.pathname.startsWith("/log/") && !isLogIndex(),
  );
  const isLog = createMemo(() => isLogIndex() || isLogArticle());
  const logAriaCurrent = createMemo<"page" | "location" | undefined>(() => {
    if (isLogIndex()) {
      return "page";
    }
    if (isLogArticle()) {
      return "location";
    }
    return undefined;
  });

  return (
    <header class="header">
      <a class="wordmark" href="/">
        nyatinte.com
      </a>
      <nav aria-label="メインナビゲーション" class="navigation">
        <a
          aria-current={isHome() ? "page" : undefined}
          aria-label="ホーム"
          class={{ current: isHome() }}
          href="/"
          title="ホーム"
        >
          <span
            aria-hidden="true"
            class="icon"
            style={{ "mask-image": `url("${house}")` }}
          />
          <span class="sr-only">ホーム</span>
        </a>
        <a
          aria-label="GitHub"
          href="https://github.com/nyatinte"
          title="GitHub"
        >
          <span
            aria-hidden="true"
            class="icon"
            style={{ "mask-image": `url("${github}")` }}
          />
          <span class="sr-only">GitHub</span>
        </a>
        <a
          aria-label="X: @nyatinte"
          href="https://x.com/nyatinte"
          title="X: @nyatinte"
        >
          <span
            aria-hidden="true"
            class="icon"
            style={{ "mask-image": `url("${x}")` }}
          />
          <span class="sr-only">X: @nyatinte</span>
        </a>
        <button
          aria-label="ライト・ダークを切り替え"
          class="theme-toggle"
          onClick={() => props.toggleTheme()}
          title="ライト・ダークを切り替え"
          type="button"
        >
          <span
            aria-hidden="true"
            class="icon"
            style={{ "mask-image": `url("${sunIcon}")` }}
          />
          <span
            aria-hidden="true"
            class="icon"
            style={{ "mask-image": `url("${moonIcon}")` }}
          />
        </button>
        <a
          aria-current={logAriaCurrent()}
          aria-label="ログ"
          class={{ current: isLog() }}
          href="/log"
          title="ログ"
        >
          <span
            aria-hidden="true"
            class="icon"
            style={{ "mask-image": `url("${notebook}")` }}
          />
          <span class="sr-only">ログ</span>
        </a>
      </nav>
    </header>
  );
}
