import { error } from "@sveltejs/kit";
import { getDeck } from "../../../lib/slides/decks";
import type { PageLoad } from "./$types";

export const load: PageLoad = ({ data, params }) => {
  const deck = getDeck(params.id);
  if (!deck) {
    error(404, "スライドが見つかりません。", { code: "NOT_FOUND" });
  }
  return { ...deck, ...data };
};
