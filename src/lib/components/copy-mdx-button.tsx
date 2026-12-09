import clipboard from "@tabler/icons/outline/clipboard.svg?url";
import { getArticleCopyMarkdown } from "../log/queries";
import { CopyButton } from "./copy-button";

export function CopyMarkdownButton(props: { slug: string }) {
  return (
    <CopyButton
      icon={clipboard}
      label="Markdown をコピー"
      text={async () => (await getArticleCopyMarkdown(props.slug)) ?? ""}
    />
  );
}
