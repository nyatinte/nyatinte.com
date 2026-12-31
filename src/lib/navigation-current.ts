export type NavAriaCurrent = "page" | "location" | undefined;

export function navAriaCurrent(
  pathname: string,
  base: "/log" | "/works" | "/favorites",
): NavAriaCurrent {
  if (pathname === base || pathname === `${base}/`) {
    return "page";
  }
  if (pathname.startsWith(`${base}/`)) {
    return "location";
  }
  return undefined;
}
