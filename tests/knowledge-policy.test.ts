import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { knowledgeStatus, recentKnowledgeReports, resolveKnowledgeEvidence } from "../lib/knowledge-policy";
import { normalizeRegion, mapRegionForCountry } from "../lib/world-regions";
import type { ContentItem } from "../lib/contracts/content";
import { isFeedEligible } from "../lib/feed-policy";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import WorldMapSection from "../components/WorldMapSection";
import KnowledgeLibrary from "../components/KnowledgeLibrary";
const asOf = "2026-12-01";
// Historical acceptance cases use the evidence known on that day; newer
// reviewed additions are covered by knowledge-browser.test.ts at their date.
const allEvidence = JSON.parse(readFileSync("tests/fixtures/knowledge-policy-2026-12-01.json", "utf8"));
const seed = { ...allEvidence, policies: allEvidence.policies.filter((item: { reviewedOn: string }) => item.reviewedOn <= asOf) };

test("reviewed reference roles remain distinct and trends name their evidence", () => {
  const result = resolveKnowledgeEvidence(seed, "esg-disclosure", asOf);
  assert.equal(result.policies.length, seed.policies.length);
  assert.equal(result.policies.filter((item) => item.status === "current").length, 3);
  assert.equal(result.trends.length, 3);
  assert.ok(knowledgeStatus(result.policies.find((item) => item.id.startsWith("jp-"))!).includes("草案"));
  assert.deepEqual(resolveKnowledgeEvidence(seed, "unknown", asOf), { policies: [], trends: [] });
});
test("unverified, contradictory, future-dated or imprecise original links fail closed", () => {
  for (const patch of [{ reviewedOn: "2026-12-02" }, { reviewedOn: "2026-02-30" }, { sourceUrl: "https://www.asic.gov.au/" }, { issuerHost: "example.com" }, { reviewMethod: "domain_match" }, { status: "current", documentKind: "咨询文件" }]) {
    const result = resolveKnowledgeEvidence({ version: 1, policies: [{ ...seed.policies[3], ...patch }], trends: [] }, "esg-disclosure", asOf);
    assert.equal(result.policies.length, 0);
  }
});
test("explicitly shared documents retain one identity and unrelated topics gain no automatic membership", () => {
  const disclosure = resolveKnowledgeEvidence(seed, "esg-disclosure", asOf);
  const climate = resolveKnowledgeEvidence(seed, "climate-risk", asOf);
  assert.equal(climate.policies.length, 4); assert.equal(climate.trends.length, 2);
  assert.equal(climate.policies[0].id, disclosure.policies[0].id);
  assert.equal(climate.policies[0].sourceUrl, disclosure.policies[0].sourceUrl);
  assert.equal(resolveKnowledgeEvidence(seed, "biodiversity", asOf).policies.length, 0);
});
test("document evolution requires reviewed precise evidence and never infers commencement as a new node", () => {
  const record = seed.policies.find((item: { id: string }) => item.id === "nz-cs1-amendment-2026");
  const data = { version: 1, policies: [{ ...record, evolution: [...record.evolution,
    { ...record.evolution[0], id: "wrong-host", issuerHost: "example.com" },
    { ...record.evolution[0], id: "future", occurredOn: "2026-12-02" },
    { ...record.evolution[0], id: "no-locator", evidenceLocator: "" },
    { ...record.evolution[0], id: "clock", stage: "date_arrived" }] }], trends: [] };
  const result = resolveKnowledgeEvidence(data, "climate-risk", asOf).policies[0];
  assert.deepEqual(result.evolution?.map((item) => item.stage), ["issued", "consultation_closed"]);
  assert.equal(result.evolution?.length, 2);
});
test("expired checks stop presenting current requirements or supporting trend conclusions", () => {
  const result = resolveKnowledgeEvidence(seed, "esg-disclosure", "2027-02-01");
  assert.equal(result.policies.length, seed.policies.length);
  assert.ok(result.policies.every((item) => !item.fresh && knowledgeStatus(item).includes("复核")));
  assert.equal(result.trends.length, 0);
});
test("map server markup uses single-text SVG titles and explicit accessible selection controls", () => {
  const policies = resolveKnowledgeEvidence(seed, "esg-disclosure", asOf).policies;
  const html = renderToStaticMarkup(createElement(WorldMapSection, { regions: [], zoneName: "ESG 信息披露", policies, selected: "全球", onRegionChange: () => {} }));
  const titles = [...html.matchAll(/<title>(.*?)<\/title>/g)].map((match) => match[1]);
  assert.equal(titles.length, 253);
  assert.ok(Buffer.byteLength(html) < 200_000, "map geometry must not return to server markup or hydration data");
  assert.ok(titles.every((title) => !title.includes("<")));
  assert.ok(html.includes('aria-label="国家 / 地区"') && html.includes('aria-label="地图缩放"'));
  const library = renderToStaticMarkup(createElement(KnowledgeLibrary, { policies, selected: "全球" }));
  assert.ok(library.includes('aria-label="资料状态"'));
  assert.ok(library.includes(`${policies.length} 项已核对资料`) || library.includes(`${policies.length}<!-- --> 项已核对资料`));
});
test("issued future-period standards do not become current automatically at the application date", () => {
  const before = resolveKnowledgeEvidence(seed, "esg-disclosure", asOf).policies.find((item) => item.id === "nz-cs1-amendment-2026")!;
  assert.equal(before.status, "adopted_future"); assert.equal(before.fresh, true);
  assert.equal(before.effectiveOn, "2026-12-01"); assert.equal(before.applicationStartsOn, "2027-01-01");
  const due = resolveKnowledgeEvidence(seed, "esg-disclosure", "2027-01-01").policies.find((item) => item.id === before.id)!;
  assert.equal(due.status, "adopted_future"); assert.equal(due.fresh, false);
});
test("country-specific regions take priority without conflating Hong Kong or Taiwan with mainland rules", () => {
  assert.equal(normalizeRegion("中国香港"), "中国香港");
  assert.equal(normalizeRegion("中国台湾"), "中国台湾");
  assert.equal(mapRegionForCountry("jp", ["亚洲", "日本"]), "日本");
  assert.equal(mapRegionForCountry("fr", ["欧盟"]), "欧盟");
  assert.equal(mapRegionForCountry("za", []), "南非");
});
test("recent reports preserve public gates, deduplicate tracking URLs and exclude old/future material", () => {
  const contents = JSON.parse(readFileSync("data/publication/contents.json", "utf8")) as ContentItem[];
  const eligible = contents.find((item) => isFeedEligible(item))!;
  const item = { ...eligible, id: "one", articleUrl: "https://example.com/article?utm_source=one", publishedAt: "2026-11-29T00:00:00.000Z", pipeline: { ...eligible.pipeline!, storyId: "one" } };
  const result = recentKnowledgeReports([item,
    { ...item, id: "tracking-copy", articleUrl: "https://example.com/article?utm_source=two" },
    { ...item, id: "future", publishedAt: "2026-12-02T00:00:00Z" },
    { ...item, id: "future-shanghai-day", publishedAt: "2026-12-01T16:00:00Z" },
    { ...item, id: "old", publishedAt: "2026-01-01T00:00:00Z" },
    { ...item, id: "low-score", pipeline: { ...item.pipeline, score: 29 } }], asOf);
  assert.deepEqual(result.map((record) => record.id), ["one"]);
});

test("bounded regional candidates retain older local articles beyond the global twelve-report preview", () => {
  const contents = JSON.parse(readFileSync("data/publication/contents.json", "utf8")) as ContentItem[];
  const original = contents.find((item) => isFeedEligible(item))!;
  const items = Array.from({ length: 15 }, (_, index) => ({ ...original, id: `regional-${index}`, region: index === 14 ? "新西兰" : "欧盟", articleUrl: `https://example.com/${index}`, publishedAt: `2026-11-${String(30 - index).padStart(2, "0")}T00:00:00Z`, pipeline: { ...original.pipeline!, storyId: `regional-${index}` } }));
  assert.equal(recentKnowledgeReports(items, asOf, 12).some((item) => item.region === "新西兰"), false);
  assert.equal(recentKnowledgeReports(items, asOf, 100).filter((item) => item.region === "新西兰").length, 1);
});
