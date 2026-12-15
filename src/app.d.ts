/// <reference types="vite/client" />
/// <reference types="filesystem-routing/types" />
/// <reference types="@solidjs/vite-plugin/virtual-modules" />
/// <reference types="@solidjs/vite-plugin/boundary-modules" />

export {};

declare module "@solidjs/web" {
  interface RequestEventLocals {
    articleMissing?: boolean;
    logPageMissing?: boolean;
  }
}

declare module "@solidjs/router" {
  interface RouteInfo {
    isError?: boolean;
  }
}

declare global {
  const __PREVIEW_EDIT__: boolean;
  const __PREVIEW_PR__: string;
  const __PREVIEW_SHA__: string;
  const __SOLID_GRAB_ENABLED__: boolean;

  namespace Cloudflare {
    interface Env {
      ACCESS_AUDIENCE?: string;
      ACCESS_TEAM_DOMAIN?: string;
    }
  }

  namespace App {
    interface Error {
      code?: "NOT_FOUND";
    }
  }
}
