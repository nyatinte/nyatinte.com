import { error } from "@sveltejs/kit";
import { getDeckComponent } from "../../../lib/slides/deck-components";
import type { PageLoad } from "./$types";

export const load: PageLoad = ({ data }) => {
  const component = getDeckComponent(data.id);
  if (!component) {
    error(404, "スライドが見つかりません。", { code: "NOT_FOUND" });
  }
  return { ...data, component };
};
