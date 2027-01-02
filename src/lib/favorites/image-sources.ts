import { favorites } from "./favorites";

export const favoriteImageSources = new Set(
  JSON.stringify(favorites).match(/\/images\/favorites\/[^"]+/gu),
);
