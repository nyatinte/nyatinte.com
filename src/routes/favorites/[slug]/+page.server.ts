import { error } from "@sveltejs/kit";
import { getFavorite } from "../../../lib/favorites/favorites";
import { parseFavoriteVariant } from "../../../lib/favorites/variant";
import { resolveArticleImage } from "../../../lib/log/og-image";
import { canonicalSiteUrl } from "../../../lib/server/agent-ready/constants";
import { resolvePageOgImage } from "../../../lib/server/og-image";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params, url }) => {
  const favorite = getFavorite(params.slug);
  if (!favorite) {
    error(404, "好きなものが見つかりません。", { code: "NOT_FOUND" });
  }
  return {
    canonicalUrl: canonicalSiteUrl(`/favorites/${favorite.slug}`),
    favorite,
    image: resolveArticleImage({ sharedUrl: resolvePageOgImage() }),
    variant: parseFavoriteVariant(url.searchParams.get("variant")),
  };
};
