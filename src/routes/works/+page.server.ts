import { resolveArticleImage } from "../../lib/log/og-image";
import { canonicalSiteUrl } from "../../lib/server/agent-ready/constants";
import { resolvePageOgImage } from "../../lib/server/og-image";
import { works } from "../../lib/works/works";
import type { PageServerLoad } from "./$types";

const worksDescription = "これまでにつくったアプリ、ツール、実験の展示室。";

export const load: PageServerLoad = () => ({
  canonicalUrl: canonicalSiteUrl("/works"),
  description: worksDescription,
  image: resolveArticleImage({ sharedUrl: resolvePageOgImage() }),
  works,
});
