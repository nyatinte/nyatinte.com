import { error } from "@sveltejs/kit";
import { resolveArticleImage } from "../../../lib/log/og-image";
import { canonicalSiteUrl } from "../../../lib/server/agent-ready/constants";
import { resolvePageOgImage } from "../../../lib/server/og-image";
import { getDeck } from "../../../lib/slides/decks.server";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => {
  const deck = getDeck(params.id);
  if (!deck) {
    error(404, "スライドが見つかりません。", { code: "NOT_FOUND" });
  }
  return {
    canonicalUrl: canonicalSiteUrl(`/slides/${deck.id}`),
    date: deck.date,
    description: deck.description,
    id: deck.id,
    image: resolveArticleImage({
      image: deck.image,
      sharedUrl: resolvePageOgImage(),
      title: deck.title,
    }),
    title: deck.title,
  };
};
