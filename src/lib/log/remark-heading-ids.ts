import type { HeadingInfo, ParsePlugin } from "mdsvex";
import { slugifyHeading } from "./toc";

export function headingSlug(title: string, { depth }: HeadingInfo) {
  return depth === 2 || depth === 3 ? slugifyHeading(title) : "";
}

export const remarkHeadingIds: ParsePlugin = {
  heading: {
    parse(node) {
      if (node.depth !== 2 && node.depth !== 3) {
        return;
      }
      return () => {
        const id = node.attrs.id;
        const title = node.text_content;
        const link = node.append("link", { href: `#${id}` });
        link.attrs["aria-label"] = `『${title}』へのリンク`;
        link.attrs.class = "heading-anchor";
      };
    },
  },
};
