import { loadArticleComponent } from "../../../lib/log/components";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ data, params }) => ({
  ...data,
  component: await loadArticleComponent(params.slug),
});
