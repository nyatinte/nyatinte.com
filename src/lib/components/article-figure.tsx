import { Show } from "solid-js";
import "./article-figure.css";

export function ArticleFigure(props: {
  eyebrow?: string;
  html: string;
  note?: string;
  title: string;
}) {
  return (
    <figure class="thought">
      <figcaption>
        <Show when={props.eyebrow}>
          {(eyebrow) => <span class="eyebrow">{eyebrow()}</span>}
        </Show>
        <strong>{props.title}</strong>
      </figcaption>
      <div style={{ display: "contents" }} innerHTML={props.html} />
      <Show when={props.note}>
        {(note) => <p class="figure-note">{note()}</p>}
      </Show>
    </figure>
  );
}
