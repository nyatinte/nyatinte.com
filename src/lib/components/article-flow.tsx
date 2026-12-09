import "./article-flow.css";

export function ArticleFlow(props: { html: string }) {
  return <div class="spaces-flow" innerHTML={props.html} />;
}
