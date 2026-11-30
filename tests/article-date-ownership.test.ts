import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { collectWebpageSource, extractWebpageMaterials, type SourceConfig } from "../lib/pipeline/collect";

const source: SourceConfig = { id: "date-fixture", name: "日期测试", type: "webpage", url: "https://example.com/news", contentType: "政策", region: "中国", linkPatterns: ["/article/"] };

test("a list date belongs to one article, not its newer neighbours", () => {
  const html = '<ul><li><a href="/article/older">较早发布的气候政策</a><span>2026-11-13</span></li><li><a href="/article/newer">最新发布的气候政策</a><span>2026-11-26</span></li></ul>';
  const items = extractWebpageMaterials(html, source);
  assert.deepEqual(items.map((item) => item.publishedAt.slice(0, 10)), ["2026-11-13", "2026-11-26"]);
});

test("ambiguous shared containers leave the date unknown, including misconfigured item selectors", () => {
  const html = '<div><a href="/article/unknown">缺少日期的气候政策</a><a href="/article/newer">最新发布的气候政策</a><time>2026-11-26</time></div>';
  assert.equal(extractWebpageMaterials(html, source).length, 0);
  assert.ok(extractWebpageMaterials(html, source, true).every((item) => item.publishedAt === ""));
  assert.equal(extractWebpageMaterials(html, { ...source, selectors: { item: "div", link: "a", title: "a", date: "time" } }).length, 0);
});

test("nested single-article rows and dated URLs still work without borrowing neighbouring dates", () => {
  const html = '<section><div><span><a href="/article/one">嵌套的气候政策文章</a></span><time datetime="2026-11-13"></time></div><div><a href="/article/2026/11/20/two">路径日期的气候政策</a></div><footer>2026-11-26</footer></section>';
  assert.deepEqual(extractWebpageMaterials(html, source).map((item) => item.publishedAt.slice(0, 10)), ["2026-11-13", "2026-11-20"]);
});

test("an effective date inside the headline cannot impersonate a publication date", () => {
  const html = '<li><a href="/article/undated">2026年11月1日起实施气候披露政策</a></li>';
  assert.equal(extractWebpageMaterials(html, source).length, 0);
  assert.equal(extractWebpageMaterials(html, source, true)[0].publishedAt, "");
});

test("a row title preceding an English date survives filtering while the generic read link is not the headline", () => {
  const html = '<table><tr><td>Our draft climate reporting roadmap consultation is now closed<p>2 October 2026</p><a href="/article/roadmap">Read article</a></td><td>Climate Alert <a href="/article/index">Browse</a></td></tr></table>';
  const items = extractWebpageMaterials(html, { ...source, keywords: ["climate"], selectors: { item: "td", title: ":scope", link: "a", date: "p" } });
  assert.equal(items.length, 1); assert.match(items[0].title, /^Our draft climate reporting roadmap/);
  assert.equal(items[0].publishedAt.slice(0, 10), "2026-10-02");
});

test("whole-row titles cannot borrow a topic from another linked article even with a dated URL", () => {
  const html = '<td><a href="/article/2026/10/02/one">Read article</a><a href="/article/two">Climate reporting standard</a><p>2 October 2026</p></td>';
  assert.equal(extractWebpageMaterials(html, { ...source, keywords: ["climate"], selectors: { item: "td", title: ":scope", link: "a", date: "p" } }).length, 0);
});

test("the enriched publication date determines stable IDs across changing listing dates", async () => {
  let base = "", listDate = "2026-11-26";
  const server = createServer((req, res) => {
    res.end(req.url === "/news" ? `<li><a href="${base}/article/one">同一气候政策的列表标题</a><time>${listDate}</time></li>`
      : '<meta property="article:published_time" content="2026-11-13T09:00:00Z"><h1>同一气候政策原文标题</h1><p>原文明确公布了适用对象、实施安排和具体要求。</p>');
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  try {
    const config = { ...source, url: `${base}/news`, followArticleMetadata: true };
    const first = (await collectWebpageSource(config))[0];
    listDate = "2026-11-27";
    const second = (await collectWebpageSource(config))[0];
    assert.equal(first.publishedAt, "2026-11-13T09:00:00.000Z");
    assert.equal(first.id, second.id); assert.equal(first.content.id, first.id);
    assert.equal(second.content.id, second.id);
  } finally { server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); }
});
