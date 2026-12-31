import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { adjacentWorks, getWork, works } from "./works";
import { worksTransitionSlug } from "./view-transition";
import {
  clearWorksTransitionSlug,
  setWorksTransitionSlug,
  worksTransitionSlugState,
} from "./works-transition.svelte";

test("contains six works in display order", () => {
  expect(works.map((work) => work.slug)).toEqual([
    "nyatinte-com",
    "screamshot",
    "waddly",
    "pogo",
    "prw",
    "ccexp",
  ]);
});

test("uses short summaries for nyatinte.com and Waddly", () => {
  expect(getWork("nyatinte-com")?.summary).toBe("この個人サイト");
  expect(getWork("waddly")?.summary).toBe(
    "キーボード入力に反応する macOS デスクトップペット",
  );
});

test("marks ccexp as archived", () => {
  expect(getWork("ccexp")?.status).toBe("アーカイブ");
  expect(works.filter((work) => work.status === "アーカイブ")).toHaveLength(1);
});

test("does not include nandemo-eat", () => {
  expect(getWork("nandemo-eat")).toBeUndefined();
});

test("points every work image at its static webp with positive dimensions", () => {
  for (const work of works) {
    expect(work.image.src).toBe(`/images/works/${work.slug}.webp`);
    expect(Number.isInteger(work.image.width)).toBe(true);
    expect(Number.isInteger(work.image.height)).toBe(true);
    expect(work.image.width).toBeGreaterThan(0);
    expect(work.image.height).toBeGreaterThan(0);
  }
});

test("gives Waddly its reading", () => {
  expect(getWork("waddly")?.reading).toBe("ワドリー");
  expect(works.filter((work) => work.reading !== undefined)).toHaveLength(1);
});

test("ships every work image from the static directory", () => {
  const sources = works.flatMap((work) => [
    work.image.src,
    ...(work.image.animatedSrc ? [work.image.animatedSrc] : []),
    ...(work.slide ? [work.slide.image.src] : []),
  ]);
  for (const source of sources) {
    expect(existsSync(join("static", source)), source).toBe(true);
  }
});

test("points animated work images at their animated webp", () => {
  const animated = works.filter((work) => work.image.animatedSrc !== undefined);
  expect(animated.map((work) => work.slug)).toEqual(["waddly", "pogo", "prw"]);
  for (const work of animated) {
    expect(work.image.animatedSrc).toBe(
      `/images/works/${work.slug}-animated.webp`,
    );
  }
});

test("describes screamshot with its catchphrase, Anomaly Blood, and X post", () => {
  const screamshot = getWork("screamshot");
  expect(screamshot?.image.animatedSrc).toBeUndefined();
  expect(screamshot?.image.width).toBe(1280);
  expect(screamshot?.image.height).toBe(520);
  expect(screamshot?.summary).toBe(
    "よすぎて叫ぶ、スクショツール。macOS のスクリーンショット＆注釈ツール",
  );
  const links = screamshot?.description.flat() ?? [];
  expect(links).toContainEqual({
    href: "/log/bloodlang-timeline",
    label: "Anomaly が開発している新言語 Blood",
  });
  const text = (screamshot?.description.flat() ?? [])
    .map((part) => (typeof part === "string" ? part : part.label))
    .join("");
  expect(text).toContain("Anomaly");
  expect(screamshot?.links).toEqual(
    expect.arrayContaining([
      {
        href: "https://x.com/nyatinte/status/2137388403176198581",
        icon: "x",
        label: "X のポスト",
      },
      {
        href: "https://github.com/nyatinte/screamshot/releases/latest",
        icon: "download",
        label: "Releases",
      },
      {
        href: "https://github.com/nyatinte/screamshot",
        icon: "github",
        label: "GitHub",
      },
      {
        href: "/log/bloodlang-timeline",
        icon: "log",
        label: "関連ログ",
      },
    ]),
  );
});

test("links pogo to its slide in the story and the slide card", () => {
  const pogo = getWork("pogo");
  expect(pogo?.description.flat()).toContainEqual({
    href: "/slides/pogostuck",
    label: "スライド",
  });
  expect(pogo?.slide).toEqual({
    description:
      "Pogostuck を1年やって Pogo Legend になった話と、Web 画面でポゴる話",
    href: "/slides/pogostuck",
    image: {
      alt: "ポゴで遊ぼう のスライド表紙",
      height: 630,
      src: "/slides/pogostuck/og.png",
      width: 1200,
    },
    title: "ポゴで遊ぼう",
  });
  expect(works.filter((work) => work.slide !== undefined)).toHaveLength(1);
});

test("gives every work categories, icon links, and repository metadata", () => {
  for (const work of works) {
    expect(work.categories.length).toBeGreaterThan(0);
    expect(work.links.length).toBeGreaterThan(0);
    for (const link of work.links) {
      expect(link.icon).toBeTruthy();
    }
    expect(work.repo?.owner).toBe("nyatinte");
    expect(work.repo?.url).toBe(
      `https://github.com/nyatinte/${work.repo?.name}`,
    );
    expect(work.repo?.language).toBeTruthy();
    expect(work.repo?.license).toBe("MIT");
    expect(work.repo?.description).toBeTruthy();
  }
  expect(getWork("ccexp")?.repo?.stars).toBe(270);
  expect(getWork("waddly")?.repo?.stars).toBe(2);
  expect(getWork("prw")?.repo?.stars).toBe(1);
});

test("keeps every description paragraph as non-empty strings and links", () => {
  for (const work of works) {
    for (const paragraph of work.description) {
      expect(paragraph.length).toBeGreaterThan(0);
      for (const part of paragraph) {
        if (typeof part === "string") {
          expect(part.length).toBeGreaterThan(0);
        } else {
          expect(part.href.length).toBeGreaterThan(0);
          expect(part.label.length).toBeGreaterThan(0);
        }
      }
    }
  }
});

test("finds a work by slug", () => {
  expect(getWork("pogo")?.title).toBe("ポゴ");
  expect(getWork("pogo")?.links[0]?.reload).toBe(true);
});

test("returns adjacent works at head, middle, and tail", () => {
  expect(adjacentWorks("nyatinte-com")).toEqual({
    previous: undefined,
    next: { slug: "screamshot", title: "screamshot" },
  });
  expect(adjacentWorks("waddly")).toEqual({
    previous: { slug: "screamshot", title: "screamshot" },
    next: { slug: "pogo", title: "ポゴ" },
  });
  expect(adjacentWorks("ccexp")).toEqual({
    previous: { slug: "prw", title: "prw" },
    next: undefined,
  });
});

test("returns no adjacent works for an unknown slug", () => {
  expect(adjacentWorks("nandemo-eat")).toEqual({
    previous: undefined,
    next: undefined,
  });
});

test("clears the works transition slug only for the latest token", () => {
  const first = setWorksTransitionSlug("pogo");
  expect(worksTransitionSlugState()).toBe("pogo");
  const second = setWorksTransitionSlug("waddly");
  expect(clearWorksTransitionSlug(first)).toBe(false);
  expect(worksTransitionSlugState()).toBe("waddly");
  expect(clearWorksTransitionSlug(second)).toBe(true);
  expect(worksTransitionSlugState()).toBeNull();
});

test("resolves the transition slug between the list and a work", () => {
  expect(worksTransitionSlug("/works", "/works/pogo")).toBe("pogo");
  expect(worksTransitionSlug("/works/", "/works/pogo/")).toBe("pogo");
  expect(worksTransitionSlug("/works/", "/works/pogo")).toBe("pogo");
  expect(worksTransitionSlug("/works/pogo", "/works")).toBe("pogo");
  expect(worksTransitionSlug("/works/pogo/", "/works/")).toBe("pogo");
  expect(worksTransitionSlug("/works/nyatinte-com", "/works")).toBe(
    "nyatinte-com",
  );
  expect(worksTransitionSlug("/", "/works/pogo")).toBeNull();
  expect(worksTransitionSlug("/works", "/works")).toBeNull();
  expect(worksTransitionSlug("/works", "/works/pogo/extra")).toBeNull();
  expect(worksTransitionSlug("/works", "/log/pogo")).toBeNull();
});
