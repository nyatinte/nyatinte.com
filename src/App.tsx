import "./lib/styles/theme-transition.css";
import "./lib/styles/home-tokens.css";
import "./lib/styles/share-action.css";
import "./lib/styles/layout.css";
import { Link, Meta } from "@solidjs/meta";
import { createRouter, useLocation, useRouteMatches } from "@solidjs/router";
import { fileRoutes } from "@solidjs/router/fs";
import {
  clientOnly,
  getRequestEvent,
  httpStatus,
  type JSX,
} from "@solidjs/web";
import {
  createMemo,
  createSignal,
  Errored,
  lazy,
  onSettled,
  Show,
} from "solid-js";
import { pageRoutes } from "virtual:file-routes";
import { BackToTop } from "./lib/components/back-to-top";
import { HomeNavigation } from "./lib/components/home-navigation";
import {
  type HomeTheme,
  homeThemeMessage,
  nextHomeTheme,
  persistHomeTheme,
  readAppliedHomeTheme,
} from "./lib/home-theme";
import { HOME_THEME_COLOR } from "./lib/home-theme-color";
import {
  ArticleStatusContext,
  createArticleStatus,
  useArticleStatus,
} from "./lib/log/article-status";
import { logRssUrl, logTitle } from "./lib/log/constants";
import { matchAgentRoute } from "./lib/server/agent-ready/routes";
import { useViewTransitionNavigation } from "./lib/navigation-view-transition";

const Router = createRouter({ routes: fileRoutes(pageRoutes) });

const RuntimeErrorPage = lazy(() => import("./lib/components/error-page"), {
  export: "ErrorPage",
});

const SolidGrabDevtools = __SOLID_GRAB_ENABLED__
  ? clientOnly(() => import("./lib/components/solid-grab-devtools"))
  : undefined;

function RootLayout(props: { children?: JSX.Element }) {
  const [theme, setTheme] = createSignal<HomeTheme | null>(null);
  const [themeMessage, setThemeMessage] = createSignal("");
  const [orbitTurn, setOrbitTurn] = createSignal<number | null>(null);
  const [hasRuntimeError, setHasRuntimeError] = createSignal(false);
  const articleStatus = useArticleStatus();

  useViewTransitionNavigation();

  const matches = useRouteMatches();
  const location = useLocation();
  const articleRoute = createMemo(() => matchAgentRoute(location.pathname));
  const serverArticleMissing =
    getRequestEvent()?.locals.articleMissing === true;
  const serverLogPageMissing =
    getRequestEvent()?.locals.logPageMissing === true;
  const isErrorRoute = createMemo(() => {
    if (hasRuntimeError()) {
      return true;
    }
    if (matches().some((match) => match.route.info?.isError === true)) {
      return true;
    }
    const route = articleRoute();
    const missing = articleStatus.missingSlug();
    return (
      serverArticleMissing ||
      serverLogPageMissing ||
      (route?.kind === "log-detail" && route.slug === missing)
    );
  });

  onSettled(() => {
    setTheme(readAppliedHomeTheme());
  });

  function toggleTheme() {
    const next = nextHomeTheme(theme());
    setTheme(next);
    setOrbitTurn((prev) => (prev ?? (next === "light" ? 180 : 0)) + 180);
    setThemeMessage(homeThemeMessage(next));
    persistHomeTheme(next);
  }

  return (
    <>
      <Meta content="light dark" name="color-scheme" />
      <Show
        fallback={
          <>
            <Meta
              content={HOME_THEME_COLOR.light}
              media="(prefers-color-scheme: light)"
              name="theme-color"
            />
            <Meta
              content={HOME_THEME_COLOR.dark}
              media="(prefers-color-scheme: dark)"
              name="theme-color"
            />
          </>
        }
        when={theme()}
      >
        {(currentTheme) => (
          <Meta content={HOME_THEME_COLOR[currentTheme()]} name="theme-color" />
        )}
      </Show>
      <Show when={!isErrorRoute()}>
        <Link
          href={logRssUrl}
          rel="alternate"
          title={logTitle}
          type="application/rss+xml"
        />
      </Show>
      <div
        class="site"
        style={
          orbitTurn() === null
            ? undefined
            : { "--orbit-turn": `${orbitTurn()}deg` }
        }
      >
        <Show when={!isErrorRoute()}>
          <HomeNavigation toggleTheme={toggleTheme} />
          <span aria-live="polite" class="theme-announcement">
            {themeMessage()}
          </span>
          <BackToTop />
        </Show>
        <Errored
          fallback={(err) => {
            httpStatus(500);
            setHasRuntimeError(true);
            const failure = err();
            const message =
              failure instanceof Error
                ? failure.message
                : "予期しないエラーが発生しました。";
            return <RuntimeErrorPage message={message} />;
          }}
        >
          {props.children}
        </Errored>
        {SolidGrabDevtools && <SolidGrabDevtools />}
      </div>
    </>
  );
}

export default function App() {
  const articleStatus = createArticleStatus();
  return (
    <ArticleStatusContext value={articleStatus}>
      <Router>{(props) => <RootLayout>{props.children}</RootLayout>}</Router>
    </ArticleStatusContext>
  );
}
