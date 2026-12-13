import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { extractSourceArticleBody, type SourceConfig } from "../lib/pipeline/collect";
import { isWithinSourceScope } from "../lib/pipeline/source-scope";
import { isFeedEligible } from "../lib/feed-policy";
import { decideSelection } from "../lib/pipeline/score";

const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const sources: SourceConfig[] = read("data/sources.json").sources;
const ids = ["nvidia-sustainability-blog", "microsoft-sustainability-blog", "google-sustainability-blog"];
const input = read("data/research/corporate-blogs-2026-12-14/input.json");

test("corporate blogs use bounded official category feeds without activating general company feeds", () => {
  for (const id of ids) {
    const source = sources.find(x => x.id === id)!;
    assert.equal(source.enabled, true);
    assert.equal(source.type, "rss");
    assert.ok(/sustainability/.test(source.url));
    assert.ok(source.limit! <= 4 && source.maxArticleFetches! <= 4 && source.recencyDays === 30);
    assert.equal(source.scope?.profile, "esg-substantive-v1");
    assert.ok(source.scope?.allowedHosts.includes(new URL(source.url).hostname));
    assert.ok(source.followArticleMetadata && source.articleBodySelector);
  }
  assert.equal(sources.find(x => x.id === "google-blog")?.enabled, false);
});

test("actual missed articles pass scope while games, products, protocol and unrelated hosts stay out", () => {
  for (const row of input.rows) {
    const source = sources.find(x => x.id === row.sourceId)!;
    assert.ok(isWithinSourceScope(row.material, source.scope));
    assert.equal(row.material.publishedAt, row.metadataEvidence.rssDate);
    assert.equal(row.material.publishedAt.slice(0, 10), row.metadataEvidence.articleDate.slice(0, 10));
  }
  const nvidia = sources.find(x => x.id === ids[0])!;
  const base = input.rows[0].material;
  for (const patch of [
    { title: "Farming Simulator on GeForce NOW", summary: "Sustainability report", body: "Emissions target" },
    { title: "New GPU product", summary: "A new computing platform", body: "Computing benchmark data" },
    { title: "CEO attends a summit", summary: "Speakers and agenda", body: "Attendance and venue" },
    { articleUrl: "https://example.com/copied-company-story" },
  ]) assert.equal(isWithinSourceScope({ ...base, ...patch }, nvidia.scope), false);
});

test("body selection preserves substantive paragraphs and removes configured newsletter noise", () => {
  const source = sources.find(x => x.id === ids[2])!;
  const html = '<div class="article-container__content"><p>First water stewardship commitment.</p><p>Second replenishment project.</p><section class="uni-article-newsletter">Register for product offers</section><script>tracking()</script></div>';
  const body = extractSourceArticleBody(html, source);
  assert.ok(body.includes("First water") && body.includes("Second replenishment"));
  assert.ok(!body.includes("Register") && !body.includes("tracking"));
});

test("backfilled scores and original dates are not overridden to obtain selection", () => {
  const contents = read("data/publication/contents.json");
  const results = read("data/research/corporate-blogs-2026-12-14/results.json").results;
  for (const result of results) {
    const item = contents.find((x: any) => x.id === result.id);
    const score = read(`data/research/corporate-blogs-2026-12-14/${result.id}-scoring.json`);
    const expected = decideSelection(score.runs, "T1_5");
    assert.equal(item.pipeline.score, expected.displayScore);
    assert.equal(item.recommended, expected.selected);
    assert.equal(item.publishedAt, result.publishedAt);
    assert.ok(isFeedEligible(item));
    if (!item.recommended) assert.equal(item.recommendReason, "");
  }
  const nvidia = contents.find((x: any) => x.id === "src-9rufda");
  assert.equal(nvidia.publishedAt, "2026-12-03T16:00:21.000Z");
  assert.ok(nvidia.summaryZh.includes("强度") && nvidia.summaryZh.includes("公司自述"));
});
