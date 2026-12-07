import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { journalPosts } from "../src/content.js";
import { createNotFoundHandler } from "../server/not-found.js";

test("all indexed pages omit the withdrawn partner, product-spec and AI promises", async () => {
  const sitemap = await readFile(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  const paths = [...sitemap.matchAll(/<loc>https:\/\/hkminijungle\.com([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.equal(paths.length, 46);
  for (const path of paths) {
    const html = await readFile(new URL(`../dist/client${path}/index.html`, import.meta.url), "utf8");
    assert.doesNotMatch(html, /HKPC|Googol|固高|生產力促進局|GreenCanvas|SIGNATURE|CANVIVA WALL|CANVIVA PANEL|550\s*(?:mm|毫米)|2,400|45\s*(?:plants|株)|Planned AI|即將導入|每月一次|once a month|Typical budget range pending|典型預算範圍待補充/, path);
  }
});
test("public customer pages retain useful guidance and concept status without internal TODO lists", async () => {
  for (const locale of ["en", "zh-hk"]) {
    for (const suffix of ["", "/about", "/contact", "/technology/xponge", "/products/canviva-one", "/products/canviva-duo"]) {
      const html = await readFile(new URL(`../dist/client/${locale}${suffix}/index.html`, import.meta.url), "utf8");
      const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<[^>]+>/g, " ");
      assert.doesNotMatch(visible, /待補充|Materials? required|CONTENT REQUIRED|specification pending|remain visibly pending|開花品種待確認/, `${locale}${suffix}`);
    }
    const duo = await readFile(new URL(`../dist/client/${locale}/products/canviva-duo/index.html`, import.meta.url), "utf8");
    assert.match(duo, locale === "en" ? /Coming soon/ : /即將上市/);
    assert.match(duo, locale === "en" ? /not an order or reservation/ : /不構成訂購或預留/);
  }
});
test("the same six journal URLs remain and neutralized articles use labelled concept media", () => {
  assert.equal(journalPosts.length, 6);
  for (const slug of ["inside-xponge", "prototype-to-place"]) {
    const article = journalPosts.find(post => post.slug === slug);
    assert.ok(article);
    assert.equal(article.imageLabel, "concept");
    assert.equal(article.galleryLabel, "concept");
    assert.doesNotMatch(JSON.stringify(article), /HKPC|Googol|固高|生產力促進局|GreenCanvas|docx-hkpc|docx-hk-googol/);
  }
});
test("sitemap dates advance for revised content rather than every rebuild", async () => {
  const xml = await readFile(new URL("../dist/client/sitemap.xml", import.meta.url), "utf8");
  for (const locale of ["en", "zh-hk"]) {
    assert.match(xml, new RegExp(`<loc>https://hkminijungle.com/${locale}/journal/inside-xponge</loc>\\s*<lastmod>2026-12-07</lastmod>`));
    assert.match(xml, new RegExp(`<loc>https://hkminijungle.com/${locale}/solutions/workplace</loc>\\s*<lastmod>2026-11-05</lastmod>`));
  }
});
test("localized fallback never uses a query value as a filesystem path and preserves 404 for HEAD", async () => {
  const reads = [];
  const handler = createNotFoundHandler(async locale => { reads.push(locale); return `<html lang="${locale}">Not found</html>`; });
  const en = await handler(new Request("https://hkminijungle.com/api/not-found?locale=en"));
  assert.equal(en.status, 404);
  assert.equal(en.headers.get("content-language"), "en");
  assert.equal(en.headers.get("x-robots-tag"), "noindex");
  await handler(new Request("https://hkminijungle.com/api/not-found?locale=../../.env"));
  assert.deepEqual(reads, ["en", "zh-hk"]);
  const head = await handler(new Request("https://hkminijungle.com/api/not-found?locale=en", { method: "HEAD" }));
  assert.equal(head.status, 404);
  assert.equal(await head.text(), "");
  assert.deepEqual(reads, ["en", "zh-hk"]);
});
