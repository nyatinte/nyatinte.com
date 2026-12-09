import { getRequestEvent, HydrationScript, type JSX } from "@solidjs/web";

const themeBootstrapScript =
  'let theme;try{theme=localStorage.getItem("nyatinte-home-theme")}catch{}if(theme==="light"||theme==="dark"){document.documentElement.dataset.homeTheme=theme}';

function pageNonce() {
  const nonce = getRequestEvent()?.nonce;
  if (typeof nonce === "string") {
    return nonce;
  }
  return typeof nonce?.script === "string" ? nonce.script : undefined;
}

export default function Document(props: { children?: JSX.Element }) {
  return (
    <html lang="ja">
      <head>
        <meta charset="utf-8" />
        <meta
          content="width=device-width, initial-scale=1, viewport-fit=cover"
          name="viewport"
        />
        <meta content="scale" name="text-scale" />
        <link href="/favicon.png" rel="icon" sizes="32x32" type="image/png" />
        <link href="/favicon.ico" rel="icon" type="image/x-icon" />
        <link
          href="/apple-touch-icon.png"
          rel="apple-touch-icon"
          sizes="180x180"
        />
        <script innerHTML={themeBootstrapScript} nonce={pageNonce()} />
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
