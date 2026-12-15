import rss from "@tabler/icons/outline/rss.svg?url";
import { logRssPath } from "../log/constants";
import "./rss-link.css";

export function RssLink() {
  return (
    <a
      class="rss"
      href={logRssPath}
      onClick={(event) => {
        event.preventDefault();
        window.location.href = logRssPath;
      }}
      style={{ "--rss-icon": `url("${rss}")` }}
    >
      <span aria-hidden="true" class="icon" />
      <span>RSS で購読</span>
    </a>
  );
}
