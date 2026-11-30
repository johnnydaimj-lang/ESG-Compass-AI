import assert from "node:assert/strict";
import test from "node:test";
import type { ContentItem } from "../lib/contracts/content";
import { fetchPrimaryCandidate, primaryCandidates, primaryOptions, registeredPrimaryUrl } from "../lib/discovery/primary-sources";
const url = "https://www.fsa.go.jp/en/news/2026/example.html";
const candidate = { url, publisherId: "fsa-jp", discoveredFrom: ["sourceRefs:media-1"], contentIds: ["media-1"] };
test("primary network targets are registered exact HTTPS hosts and constrained paths", () => {
  for (const value of ["http://www.fsa.go.jp/en/news/a", "https://www.fsa.go.jp.evil.test/en/news/a", "https://www.fsa.go.jp@127.0.0.1/en/news/a", "https://www.fsa.go.jp:8080/en/news/a", "https://www.fsa.go.jp/", "https://www.gov.br/other-department/a"]) assert.equal(registeredPrimaryUrl(value), undefined);
  assert.ok(registeredPrimaryUrl(url));
  assert.equal(registeredPrimaryUrl("https://tnfd.global/example/")?.url, "https://tnfd.global/example/");
});
test("tracking/slash duplicates retain provenance without granting document or publication status", () => {
  const items = [{ id: "media-1", contentType: "政策", sourceName: "ESG Today", sourceRefs: [{ sourceUrl: "https://tnfd.global/example/?utm_source=a" }] },
    { id: "media-2", contentType: "政策", sourceName: "ESG Today", sourceRefs: [{ sourceUrl: "https://tnfd.global/example" }] }] as ContentItem[];
  const result = primaryCandidates(items);
  assert.equal(result.length, 1); assert.deepEqual(result[0].contentIds, ["media-1", "media-2"]);
  assert.equal(result[0].url, "https://tnfd.global/example/"); assert.ok(!("score" in result[0]));
});
test("request caps fail closed and preview has no network by default", () => {
  assert.equal(primaryOptions([]).fetch, false);
  assert.deepEqual(primaryOptions(["--fetch", "--max=6"]), { fetch: true, referenceSeeds: false, max: 6 });
  for (const args of [["--max=0"], ["--max=7"], ["--max=2", "--max=3"], ["--fetch", "--fetch"], ["--url=https://example.com"]]) assert.throws(() => primaryOptions(args));
});
test("original date absence remains unknown and fetched text never becomes verified or scored", async () => {
  const fetcher = (async (_url: unknown, init?: RequestInit) => { assert.equal(init?.redirect, "manual"); return new Response(`<h1>Climate disclosure consultation</h1><main>${"Sustainability standard draft for reporting entities. ".repeat(10)}</main>`, { headers: { "content-type": "text/html" } }); }) as typeof fetch;
  const result = await fetchPrimaryCandidate(candidate, fetcher);
  assert.equal(result.status, "fetched_needs_review");
  assert.equal(result.reviewStatus, "pending_review"); assert.equal(result.documentRole, "unverified");
  assert.equal(result.scoreStatus, "not_scored");
  assert.ok("publishedAt" in result && result.publishedAt === null && result.missingPublicationDate);
  assert.ok("excerpt" in result && result.excerpt.length <= 280 && result.htmlSha256.length === 64);
});
test("redirects, overload, PDFs, empty/challenge pages and oversize bodies cannot become successful articles", async () => {
  for (const [response, expected] of [
    [new Response(null, { status: 302, headers: { location: "http://127.0.0.1/" } }), "http_failed_or_redirect"],
    [new Response(null, { status: 429 }), "rate_limited"],
    [new Response("pdf", { headers: { "content-type": "application/pdf" } }), "unsupported_document_type"],
    [new Response("<h1>Just a moment</h1>" + "challenge ".repeat(100), { headers: { "content-type": "text/html" } }), "insufficient_article_content"],
    [new Response("", { headers: { "content-type": "text/html", "content-length": "3000000" } }), "fetch_failed"],
  ] as const) {
    let calls = 0; const fetcher = (async () => { calls++; return response; }) as typeof fetch;
    assert.equal((await fetchPrimaryCandidate(candidate, fetcher)).status, expected); assert.equal(calls, 1);
  }
  let called = false;
  await assert.rejects(fetchPrimaryCandidate({ ...candidate, url: "https://127.0.0.1/private" }, (async () => { called = true; return new Response(); }) as typeof fetch));
  assert.equal(called, false);
});
