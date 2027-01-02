import { uniqueHeadingId } from "./toc";

export type HastPropertyValue = string | ReadonlyArray<string>;

export type HastProperties = Record<string, HastPropertyValue>;

export interface MarkdownNode {
  children?: Array<MarkdownNode>;
  data?: { hProperties?: HastProperties };
  depth?: number;
  type: string;
  url?: string;
  value?: string;
}

function textContent(node: MarkdownNode): string {
  if (typeof node.value === "string") {
    return node.value;
  }
  return (node.children ?? []).map(textContent).join("");
}

function applyHeadingIds(node: MarkdownNode, used: Map<string, number>) {
  if (node.type === "heading" && (node.depth === 2 || node.depth === 3)) {
    const title = textContent(node).trim();
    const id = uniqueHeadingId(title, used);
    node.data = {
      ...node.data,
      hProperties: { ...node.data?.hProperties, id },
    };
    node.children = [
      ...(node.children ?? []),
      {
        children: [],
        data: {
          hProperties: {
            ariaLabel: `『${title}』へのリンク`,
            className: ["heading-anchor"],
            href: `#${id}`,
          },
        },
        type: "link",
        url: `#${id}`,
      },
    ];
    return;
  }
  for (const child of node.children ?? []) {
    applyHeadingIds(child, used);
  }
}

export function remarkHeadingIds() {
  return (tree: unknown) => {
    applyHeadingIds(tree as MarkdownNode, new Map<string, number>());
  };
}
