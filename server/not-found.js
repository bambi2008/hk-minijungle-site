import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The query chooses between two built documents, never a filesystem path.
export function createNotFoundHandler(readDocument = locale => readFile(join(process.cwd(), "dist/client", locale, "404.html"), "utf8")) {
  return async request => {
    const locale = new URL(request.url).searchParams.get("locale") === "en" ? "en" : "zh-hk";
    const body = request.method === "HEAD" ? null : await readDocument(locale);
    return new Response(body, { status: 404, headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Language": locale === "en" ? "en" : "zh-Hant-HK",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
    } });
  };
}

export const handleNotFound = createNotFoundHandler();
