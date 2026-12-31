import { error } from "@sveltejs/kit";
import { resolveArticleImage } from "../../../lib/log/og-image";
import { canonicalSiteUrl } from "../../../lib/server/agent-ready/constants";
import { resolvePageOgImage } from "../../../lib/server/og-image";
import { adjacentWorks, getWork } from "../../../lib/works/works";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => {
  const work = getWork(params.slug);
  if (!work) {
    error(404, "作品が見つかりません。", { code: "NOT_FOUND" });
  }
  return {
    adjacent: adjacentWorks(work.slug),
    canonicalUrl: canonicalSiteUrl(`/works/${work.slug}`),
    image: resolveArticleImage({ sharedUrl: resolvePageOgImage() }),
    work,
  };
};
