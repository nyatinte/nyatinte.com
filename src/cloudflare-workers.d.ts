interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface ExecutionContext {
  passThroughOnException(): void;
  waitUntil(promise: Promise<unknown>): void;
}

declare module "cloudflare:workers" {
  export const env: Cloudflare.Env & {
    readonly ACCESS_AUDIENCE?: string;
    readonly ACCESS_TEAM_DOMAIN?: string;
  };
}
