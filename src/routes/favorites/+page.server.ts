import { favorites } from "../../lib/favorites/favorites";
import { parseFavoriteVariant } from "../../lib/favorites/variant";
import { resolveArticleImage } from "../../lib/log/og-image";
import { canonicalSiteUrl } from "../../lib/server/agent-ready/constants";
import { resolvePageOgImage } from "../../lib/server/og-image";
import type { PageServerLoad } from "./$types";

const favoritesDescription =
  "好きなゲームや、時間を忘れて遊んだものを置いています。";

export const load: PageServerLoad = ({ url }) => ({
  canonicalUrl: canonicalSiteUrl("/favorites"),
  description: favoritesDescription,
  favorites,
  image: resolveArticleImage({ sharedUrl: resolvePageOgImage() }),
  variant: parseFavoriteVariant(url.searchParams.get("variant")),
});
