import { expect, test } from "vite-plus/test";
import { buildContentSecurityPolicy, createCspNonce } from "./csp";

test("issues a fresh 16-byte base64 nonce per call", () => {
  const first = createCspNonce();
  const second = createCspNonce();

  expect(first).not.toBe(second);
  expect(atob(first)).toHaveLength(16);
});

test("builds the same directives as the SvelteKit site", () => {
  expect(buildContentSecurityPolicy("abc")).toBe(
    "default-src 'self'; frame-src 'self' https://platform.twitter.com; connect-src 'self'; font-src 'self' data:; img-src 'self' https: data:; object-src 'none'; script-src 'self' https://platform.twitter.com 'nonce-abc'; style-src 'self'; style-src-attr 'unsafe-inline'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  );
});
