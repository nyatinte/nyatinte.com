import { Meta, Title } from "@solidjs/meta";
import "./error-page.css";

function getTitle(code?: App.Error["code"]) {
  if (code === "NOT_FOUND") {
    return "ページが見つかりません";
  }
  return "ページを表示できません";
}

export function ErrorPage(props: {
  code?: App.Error["code"];
  message: string;
}) {
  return (
    <>
      <Title>{`${getTitle(props.code)} | nyatinte.com`}</Title>
      <Meta content="noindex" name="robots" />
      <main class="log error-page">
        <a class="wordmark" href="/">
          nyatinte.com
        </a>
        <h1>{getTitle(props.code)}</h1>
        <p class="message">{props.message}</p>
        <a class="back-link" href="/log">
          ログへ戻る
        </a>
      </main>
    </>
  );
}
