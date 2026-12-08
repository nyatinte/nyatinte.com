import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import "./article-figure.css";

export function ArticleFigure(props: {
  eyebrow?: string;
  title: string;
  note?: string;
  html?: string;
  children?: JSX.Element;
}) {
  return (
    <figure class="thought">
      <figcaption>
        <Show when={props.eyebrow}>
          {(eyebrow) => <span class="eyebrow">{eyebrow()}</span>}
        </Show>
        <strong>{props.title}</strong>
      </figcaption>
      <Show when={props.html}>
        {(html) => <div style={{ display: "contents" }} innerHTML={html()} />}
      </Show>
      {props.children}
      <Show when={props.note}>
        {(note) => <p class="figure-note">{note()}</p>}
      </Show>
    </figure>
  );
}
