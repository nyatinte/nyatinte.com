const nonceByteLength = 16;

export function createCspNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(nonceByteLength));
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function buildContentSecurityPolicy(nonce: string) {
  return `default-src 'self'; frame-src 'self' https://platform.twitter.com; connect-src 'self'; font-src 'self' data:; img-src 'self' https: data:; object-src 'none'; script-src 'self' https://platform.twitter.com 'nonce-${nonce}'; style-src 'self'; style-src-attr 'unsafe-inline'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;
}
