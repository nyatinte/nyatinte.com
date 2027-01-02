import { type Browser, chromium } from "playwright";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";

const targetUrl = process.env.VITE_HELLO_WORLD_URL ?? "http://127.0.0.1:8787";
const paths = [
  "/",
  "/log",
  "/log/bloodlang-timeline",
  "/log/cua-computer-use",
  "/log/happy-new-year-2027",
  "/works",
  "/works/ccexp",
  "/favorites",
  "/slides",
];
const schemes = ["light", "dark"] as const;
const widths = [1280, 390];

// Chrome は高さ 16384px を超える画像を正しく撮れない。
const sliceHeight = 8000;
const hiddenTextStyle = `
  *, *::before, *::after { transition: none !important; }
  * { content-visibility: visible !important; }
  [data-hide-text] *, [data-hide-text] ::placeholder {
    color: transparent !important;
    text-decoration-color: transparent !important;
  }
  [data-hide-text] svg text { fill: transparent !important; }
`;

interface TextItem {
  color: Array<number>;
  rects: Array<Array<number>>;
  required: number;
  text: string;
}

// ブラウザの中で実行するため、外の値を参照しない。
function collectText() {
  const context = new OffscreenCanvas(1, 1).getContext("2d", {
    willReadFrequently: true,
  });
  if (!context) {
    throw new Error("canvas を使えない");
  }
  const items: Array<TextItem> = [];
  const add = (
    element: Element,
    text: string,
    rects: Array<DOMRect>,
    style: CSSStyleDeclaration,
  ) => {
    let opacity = 1;
    for (let node: Element | null = element; node; node = node.parentElement) {
      opacity *= Number(getComputedStyle(node).opacity);
    }
    if (opacity === 0 || rects.length === 0) {
      return;
    }
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = element.closest("svg") ? style.fill : style.color;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
    const size = Number.parseFloat(style.fontSize);
    const large =
      size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    items.push({
      color: [red, green, blue, (alpha / 255) * opacity],
      rects: rects.map(({ height, left, top, width }) => [
        left + scrollX,
        top + scrollY,
        width,
        height,
      ]),
      required: element.closest(".board") ? 7 : large ? 3 : 4.5,
      text: text.trim().slice(0, 30),
    });
  };

  for (const element of document.querySelectorAll<HTMLElement>("body *")) {
    if (getComputedStyle(element).position === "fixed") {
      element.style.setProperty("display", "none", "important");
    }
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement;
    const text = walker.currentNode.nodeValue ?? "";
    if (
      !element ||
      !/[\p{L}\p{N}]/u.test(text) ||
      !element.checkVisibility({ visibilityProperty: true }) ||
      element.closest("script, style, .disabled, [aria-hidden=true]") ||
      getComputedStyle(element).clipPath === "inset(50%)"
    ) {
      continue;
    }
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    add(
      element,
      text,
      [...range.getClientRects()].filter((rect) => rect.width > 2),
      getComputedStyle(element),
    );
  }
  for (const input of document.querySelectorAll<HTMLInputElement>(
    "input[placeholder]",
  )) {
    add(
      input,
      input.placeholder,
      [input.getBoundingClientRect()],
      getComputedStyle(input, "::placeholder"),
    );
  }
  return items;
}

async function findLowContrast(input: {
  images: Array<string>;
  items: Array<TextItem>;
  sliceHeight: number;
}) {
  const slices = await Promise.all(
    input.images.map(async (image) => {
      const response = await fetch(`data:image/png;base64,${image}`);
      const bitmap = await createImageBitmap(await response.blob());
      const context = new OffscreenCanvas(
        bitmap.width,
        bitmap.height,
      ).getContext("2d", { willReadFrequently: true });
      context?.drawImage(bitmap, 0, 0);
      return context;
    }),
  );
  const problems: Array<string> = [];
  for (const { color, rects, required, text } of input.items) {
    let worst = Number.POSITIVE_INFINITY;
    for (const [left, top, width, height] of rects) {
      for (let y = top + 3; y < top + height - 2; y += 3) {
        for (let x = left + 2; x < left + width - 1; x += 3) {
          const slice = slices[Math.floor(y / input.sliceHeight)];
          const [red, green, blue, filled] = slice?.getImageData(
            x,
            y % input.sliceHeight,
            1,
            1,
          ).data ?? [0, 0, 0, 0];
          if (filled === 0) {
            continue;
          }
          const background = [red, green, blue];
          const shown = background.map(
            (value, index) => color[index] * color[3] + value * (1 - color[3]),
          );
          const [dark, light] = [shown, background]
            .map((rgb) => {
              const [r, g, b] = rgb.map((value) =>
                value <= 10
                  ? value / 255 / 12.92
                  : ((value / 255 + 0.055) / 1.055) ** 2.4,
              );
              return 0.2126 * r + 0.7152 * g + 0.0722 * b;
            })
            .toSorted((a, b) => a - b);
          worst = Math.min(worst, (light + 0.05) / (dark + 0.05));
        }
      }
    }
    if (worst < required) {
      problems.push(`${text}: ${worst.toFixed(2)}（${required} 以上が必要）`);
    }
  }
  return problems;
}

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch({ channel: "chrome" });
});

afterAll(async () => {
  await browser.close();
});

const cases = paths.flatMap((path) =>
  schemes.flatMap((scheme) => widths.map((width) => ({ path, scheme, width }))),
);

test.each(cases)(
  "$path の文字は背景とのコントラストが足りる（$scheme、幅 $width px）",
  async ({ path, scheme, width }) => {
    const context = await browser.newContext({
      bypassCSP: true,
      colorScheme: scheme,
      reducedMotion: "reduce",
      viewport: { height: 900, width },
    });
    try {
      const page = await context.newPage();
      await page.route(
        (url) => url.origin !== new URL(targetUrl).origin,
        (route) => route.abort(),
      );
      await page.goto(new URL(path, targetUrl).href);
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: hiddenTextStyle });

      let images: Array<string> = [];
      let items: Array<TextItem> = [];
      await expect
        .poll(
          async () => {
            items = await page.evaluate(collectText);
            await page.evaluate(() => {
              document.documentElement.dataset.hideText = "";
            });
            images = [];
            const height = await page.evaluate(
              () => document.documentElement.scrollHeight,
            );
            for (let y = 0; y < height; y += sliceHeight) {
              const slice = await page.screenshot({
                clip: {
                  height: Math.min(sliceHeight, height - y),
                  width,
                  x: 0,
                  y,
                },
                fullPage: true,
              });
              images.push(slice.toString("base64"));
            }
            await page.evaluate(() => {
              delete document.documentElement.dataset.hideText;
            });
            return (
              JSON.stringify(items) ===
              JSON.stringify(await page.evaluate(collectText))
            );
          },
          { message: "撮影の前後で文字の位置が変わらない", timeout: 20_000 },
        )
        .toBe(true);

      expect(items.length).toBeGreaterThan(0);
      expect(
        await page.evaluate(findLowContrast, { images, items, sliceHeight }),
      ).toEqual([]);
    } finally {
      await context.close();
    }
  },
  30_000,
);
