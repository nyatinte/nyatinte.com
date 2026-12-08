import clipboard from "@tabler/icons/outline/clipboard.svg?url";
import { CopyButton } from "./copy-button";

export function CopyMarkdownButton(props: { source: string }) {
  return (
    <CopyButton
      icon={clipboard}
      label="Markdown をコピー"
      text={props.source}
    />
  );
}
