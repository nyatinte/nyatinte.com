import xIcon from "@tabler/icons/outline/brand-x.svg?url";
import { createMemo } from "solid-js";
import { xShareUrl } from "../share";
import "./article-share.css";

export function ArticleShare(props: { title: string; url: string }) {
  const shareUrl = createMemo(() => xShareUrl(props));
  return (
    <div aria-label="記事の共有" class="share" role="group">
      <a
        class="share-action"
        href={shareUrl()}
        rel="noopener noreferrer"
        target="_blank"
      >
        <span
          aria-hidden="true"
          class="share-action-icon"
          style={{ "mask-image": `url("${xIcon}")` }}
        />
        <span>
          X でシェア<span class="share-action-sr">（新しいタブで開く）</span>
        </span>
      </a>
    </div>
  );
}
