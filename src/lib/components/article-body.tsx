import { Dynamic } from "@solidjs/web";
import { Show } from "solid-js";
import type { Component } from "solid-js";
import {
  MDXProvider,
  type MDXBuiltinComponents,
  type MDXProps,
} from "solid-marked";
import type { TocHeading } from "../log/toc";
import { ArticleClosing } from "./article-closing";
import { ArticleFigure } from "./article-figure";
import { ArticleFlow } from "./article-flow";
import { XPostCard } from "./x-post-card";

const headingTags = {
  1: "h1",
  2: "h2",
  3: "h3",
  4: "h4",
  5: "h5",
  6: "h6",
} as const;

function articleBuiltins(
  titles: ReadonlyMap<string, string>,
): MDXBuiltinComponents {
  return {
    Blockquote: (props) => <blockquote>{props.children}</blockquote>,
    Break: () => <br />,
    Code: (props) => (
      <pre>
        <code class={props.lang ? `language-${props.lang}` : undefined}>
          {props.children}
        </code>
      </pre>
    ),
    Delete: (props) => <del>{props.children}</del>,
    Emphasis: (props) => <em>{props.children}</em>,
    Heading: (props) => {
      const title = () => titles.get(props.id) ?? props.id;
      return (
        <Dynamic component={headingTags[props.depth]} id={props.id}>
          {props.children}
          <Show when={props.depth === 2 || props.depth === 3}>
            <a
              aria-label={`『${title()}』へのリンク`}
              class="heading-anchor"
              href={`#${props.id}`}
            />
          </Show>
        </Dynamic>
      );
    },
    HTML: (props) => (
      <div style={{ display: "contents" }} innerHTML={props.children ?? ""} />
    ),
    Image: (props) => (
      <img
        alt={props.alt ?? ""}
        src={props.url}
        title={props.title ?? undefined}
      />
    ),
    InlineCode: (props) => <code>{props.children}</code>,
    Link: (props) => (
      <a href={props.url} title={props.title ?? undefined}>
        {props.children}
      </a>
    ),
    List: (props) => (
      <Show fallback={<ul>{props.children}</ul>} when={props.ordered}>
        <ol start={props.start ?? undefined}>{props.children}</ol>
      </Show>
    ),
    ListItem: (props) => <li>{props.children}</li>,
    Paragraph: (props) => <p>{props.children}</p>,
    Root: (props) => <>{props.children}</>,
    Strong: (props) => <strong>{props.children}</strong>,
    Table: (props) => <table>{props.children}</table>,
    TableCell: (props) => <td>{props.children}</td>,
    TableRow: (props) => <tr>{props.children}</tr>,
    ThematicBreak: () => <hr />,
  };
}

const components = {
  ArticleClosing,
  ArticleFigure,
  ArticleFlow,
  XPostCard,
} satisfies NonNullable<MDXProps["components"]>;

export function ArticleBody(props: {
  component: Component;
  headings: ReadonlyArray<TocHeading>;
}) {
  const titles = new Map(
    props.headings.map((heading) => [heading.id, heading.title]),
  );
  return (
    <MDXProvider builtins={articleBuiltins(titles)} components={components}>
      <Dynamic component={props.component} />
    </MDXProvider>
  );
}
