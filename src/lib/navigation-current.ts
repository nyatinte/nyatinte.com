export type NavAriaCurrent = "page" | "location" | undefined;

export function normalizeRoutePathname(pathname: string): string {
  if (pathname === "/index.html") {
    return "/";
  }
  if (pathname.endsWith("/index.html")) {
    return pathname.slice(0, -"/index.html".length) || "/";
  }
  if (pathname.endsWith(".html")) {
    return pathname.slice(0, -".html".length);
  }
  return pathname;
}

export function navAriaCurrent(
  pathname: string,
  base: "/log" | "/works" | "/favorites",
): NavAriaCurrent {
  const normalized = normalizeRoutePathname(pathname);
  if (normalized === base || normalized === `${base}/`) {
    return "page";
  }
  if (normalized.startsWith(`${base}/`)) {
    return "location";
  }
  return undefined;
}
