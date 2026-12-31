import { resolveArticleImage } from "../../lib/log/og-image";
import { canonicalSiteUrl } from "../../lib/server/agent-ready/constants";
import { resolvePageOgImage } from "../../lib/server/og-image";
import { getAllDecks } from "../../lib/slides/decks.server";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = () => ({
  canonicalUrl: canonicalSiteUrl("/slides"),
  decks: getAllDecks(),
  description: "LT や勉強会で話したスライド",
  image: resolveArticleImage({ sharedUrl: resolvePageOgImage() }),
});
