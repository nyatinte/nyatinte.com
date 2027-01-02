import ogImage from "../assets/og.png?url";
import { canonicalSiteUrl } from "./agent-ready/constants";

export function resolvePageOgImage() {
  return new URL(ogImage, canonicalSiteUrl("/")).href;
}
