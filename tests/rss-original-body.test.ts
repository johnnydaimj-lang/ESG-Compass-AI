import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { collectRssSource, extractWebpageMaterials, type SourceConfig } from "../lib/pipeline/collect";
import { isWithinSourceScope, sourceScopeExcerpt } from "../lib/pipeline/source-scope";

test("opt-in RSS enrichment retains feed date/title and requires the original body; unconfigured feeds stay unchanged", async () => {
  let base = "", articleCalls = 0;
  const date = new Date(Date.now() - 3600_000).toUTCString();
  const server = createServer((req, res) => {
    if (req.url === "/feed") {
      res.setHeader("Content-Type", "application/rss+xml");
      res.end(`<rss version="2.0"><channel><title>Fixture</title><link>${base}</link><description>Test</description>
        ${["article", "missing", "failed"].map((path) => `<item><title>Board reinstates executive, CEO and director</title><link>${base}/${path}</link><pubDate>${date}</pubDate><description>Feed summary</description></item>`).join("")}</channel></rss>`);
    } else {
      articleCalls++;
      if (req.url === "/failed") { res.statusCode = 500; res.end("unavailable"); return; }
      res.end(`<h1>Truncated headline</h1>${req.url === "/article" ? '<div class="body"><p>Independent directors establish a compliance committee to oversee national security risk.</p><p>' + 'The committee reviews supplier evidence and documents its findings. '.repeat(12) + '</p><p>Final paragraph preserves the limits of the company statement.</p></div>' : '<p>No original article body</p>'}`);
    }
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const source: SourceConfig = { id: "fixture", name: "fixture", type: "rss", url: `${base}/feed`, contentType: "行业", region: "全球", limit: 3 };
  try {
    assert.equal((await collectRssSource(source)).length, 3); assert.equal(articleCalls, 0);
    const result = await collectRssSource({ ...source, followArticleMetadata: true, articleBodySelector: ".body", maxArticleFetches: 3 });
    assert.equal(result.length, 1); assert.equal(articleCalls, 3);
    assert.equal(result[0].title, "Board reinstates executive, CEO and director");
    assert.equal(result[0].publishedAt, new Date(date).toISOString());
    assert.ok(result[0].body?.includes("Independent directors"));
    assert.ok(result[0].content.body?.includes("Independent directors"));
    assert.equal(result[0].content.body, result[0].body);
    assert.ok(result[0].content.body!.length > 280 && result[0].content.body!.length <= 8000);
    assert.ok(result[0].content.body!.includes("Final paragraph preserves"));
    assert.equal(isWithinSourceScope({ ...result[0], body: result[0].content.body }, { profile: "esg-substantive-v1", allowedHosts: ["127.0.0.1"] }), true);
  } finally { server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); }
});

test("long scope context retains the ESG term without persisting a full article", () => {
  const excerpt = sourceScopeExcerpt("Background ".repeat(80) + "Independent directors investigate a governance risk.");
  assert.ok(excerpt.includes("Independent directors")); assert.ok(excerpt.length <= 280);
});

test("webpage keyword selection precedes the article budget", () => {
  const source: SourceConfig = { id: "fixture", name: "fixture", type: "webpage", url: "https://example.com/news", contentType: "政策", region: "中国", limit: 1, keywords: ["生产安全"], linkPatterns: ["/2026/"] };
  const html = '<a href="/2026/11/20/general">普通经济会议</a><a href="/2026/11/19/safety">生产安全草案通过</a>';
  const materials = extractWebpageMaterials(html, source, true);
  assert.equal(materials.length, 1); assert.equal(materials[0].title, "生产安全草案通过");
});
