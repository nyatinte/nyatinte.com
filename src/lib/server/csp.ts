const scriptTagPattern = /<script\b[^>]*>/gu;
const scriptSrcAttributePattern = /\ssrc\s*=/u;
const nonceAttributePattern = /\snonce="[^"]*"/u;
const tagEndPattern = /\s*\/?>$/u;

const baseDirectives = [
  "default-src 'self'",
  "frame-src 'self' https://platform.twitter.com",
  "connect-src 'self'",
  "font-src 'self' data:",
  "img-src 'self' https: data:",
  "object-src 'none'",
] as const;

const tailDirectives = [
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
] as const;

export function createCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function buildCspHeader(pathname: string, nonce: string): string {
  const wasmUnsafeEval = pathname === "/pogo" ? " 'wasm-unsafe-eval'" : "";
  const scriptSrc = `script-src 'self' https://platform.twitter.com 'nonce-${nonce}'${wasmUnsafeEval}`;
  return [...baseDirectives, scriptSrc, ...tailDirectives].join("; ");
}

function stampScriptTag(tag: string, nonce: string): string {
  if (scriptSrcAttributePattern.test(tag)) {
    return tag;
  }
  if (nonceAttributePattern.test(tag)) {
    return tag.replace(nonceAttributePattern, ` nonce="${nonce}"`);
  }
  return tag.replace(tagEndPattern, ` nonce="${nonce}">`);
}

export function stampInlineScriptNonces(html: string, nonce: string): string {
  return html.replaceAll(scriptTagPattern, (tag) => stampScriptTag(tag, nonce));
}
