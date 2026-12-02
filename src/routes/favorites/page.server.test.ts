import { expect, test } from "vite-plus/test";
import { favorites } from "../../lib/favorites/favorites";
import { load } from "./+page.server";
import type { PageData } from "./$types";

function result() {
  return load({} as Parameters<typeof load>[0]) as PageData;
}

test("returns the favorites list and canonical URL", () => {
  const data = result();

  expect(data.canonicalUrl).toBe("https://nyatinte.com/favorites");
  expect(data.favorites).toBe(favorites);
});
