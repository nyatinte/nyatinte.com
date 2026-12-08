import type { StartMiddleware } from "@solidjs/vite-plugin";

const middleware: StartMiddleware = async (event, next) => {
  const url = new URL(event.request.url);
  if (url.pathname === "/log" && url.searchParams.get("page") === "1") {
    url.searchParams.delete("page");
    return new Response(null, {
      headers: { location: `${url.pathname}${url.search}` },
      status: 301,
    });
  }
  return next();
};

export default middleware;
