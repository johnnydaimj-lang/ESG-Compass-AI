import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { toHomeFeedItem, toHomeZone } from "../lib/home-feed";
import { isFeedEligible, collapseByStory, buildStorySourceCounts } from "../lib/feed-policy";
import { queryContents, type ContentQuery } from "../lib/publication-query";
import { getRecommendReason } from "../lib/recommendation";
import type { ContentItem } from "../lib/contracts/content";
import { createRegulationLookup, knowledgeReportRegion } from "../lib/regulations";
import { getAllZones, getZoneKeywords } from "../lib/zones-store";
import { loadFilterRules } from "../lib/filter-rules";
import asset from "../data/world-map-asset.json";

const contents: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
const ids = (items: ContentItem[]) => items.map((item) => item.id);

test("compact feed preserves eligibility, bilingual search, filters, ranking and source counts", () => {
  const cards = contents.map(toHomeFeedItem);
  assert.deepEqual(ids(cards.filter(isFeedEligible)), ids(contents.filter(isFeedEligible)));
  const queries: ContentQuery[] = [{}, { recommended: true }, { contentType: "学术" },
    { q: "climate" }, { q: "披露" }, { q: "Reuters" }, { q: "ＣＳＲＤ" },
    { month: "2026-11" }, { q: "供应链", contentType: "行业" }, { excludeDrafts: true }];
  for (const query of queries) {
    assert.deepEqual(ids(queryContents(cards, query)), ids(queryContents(contents, query)));
  }
  assert.deepEqual(ids(collapseByStory(cards)), ids(collapseByStory(contents)));
  assert.deepEqual(buildStorySourceCounts(cards), buildStorySourceCounts(contents));
  contents.forEach((item, index) => {
    assert.equal(getRecommendReason(cards[index]), getRecommendReason(item));
    assert.equal(cards[index].academicScore, item.academicScore);
    assert.equal(cards[index].academicExcluded, item.academicExcluded);
    assert.equal(cards[index].body, undefined);
    assert.equal(cards[index].impactAnalysis, undefined);
    assert.equal(cards[index].pipeline?.fact, undefined);
  });
  const sample = contents.find((item) => isFeedEligible(item))!;
  for (const score of [29, 30.5, 101]) {
    assert.equal(isFeedEligible(toHomeFeedItem({ ...sample, pipeline: { ...sample.pipeline!, score } })), false);
  }
  assert.equal(isFeedEligible(toHomeFeedItem({ ...sample, pipeline: { ...sample.pipeline!, scoreStatus: "unavailable" } })), false);
  assert.equal(isFeedEligible(toHomeFeedItem({ ...sample, publicationHold: { reason: "source_date_conflict", reviewedOn: "2026-12-14", evidenceUrl: "https://example.com/source", note: "Source review pending" } })), false);
  for (const zone of getAllZones()) {
    assert.deepEqual(toHomeZone(zone), { id: zone.id, name: zone.name, eventIds: zone.eventIds });
  }
});

test("batch topic lookup preserves old topic matching, gate, date order and limit", () => {
  const lookup = createRegulationLookup(contents);
  const types = loadFilterRules().regulations?.contentTypes || ["政策"];
  for (const zone of getAllZones()) {
    const keywords = getZoneKeywords(zone.id);
    const expected = contents.filter((item) => isFeedEligible(item) && types.includes(item.contentType) &&
      keywords.some((keyword) => `${item.title} ${item.titleZh || ""} ${item.summary} ${item.summaryZh || ""} ${item.esgTopic} ${item.region}`.toLowerCase().includes(keyword.toLowerCase())))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 50);
    assert.deepEqual(ids(lookup(zone.id, 50)), ids(expected));
  }
  assert.deepEqual(lookup("unknown"), []);
});

test("recent updates apply editorial exclusions before the limit and route UK commentary to human rights", () => {
  const lookup = createRegulationLookup(contents);
  const excluded = ["src-kr2sdj", "src-1dpcx1e", "src-1rw4b3g", "src-101qcvv", "src-9siz54"];
  assert.ok(!lookup("esg-disclosure", Infinity, "recent-updates").some((item) => excluded.includes(item.id)));
  const commentary = lookup("labor-human-rights", 100, "recent-updates").find((item) => item.id === "src-9siz54");
  assert.ok(commentary);
  assert.equal(knowledgeReportRegion("labor-human-rights", commentary), "英国");
  assert.equal(knowledgeReportRegion("esg-disclosure", commentary), commentary.region);
  assert.equal(createRegulationLookup([{ ...commentary, pipeline: { ...commentary.pipeline!, score: 0 } }])("labor-human-rights", 100, "recent-updates").length, 0);
});

test("nature recent updates require a substantive event subject rather than incidental summary mentions", () => {
  const lookup = createRegulationLookup(contents);
  const reports = lookup("biodiversity", Infinity, "recent-updates");
  for (const id of ["src-kr2sdj", "src-1dpcx1e", "src-1rw4b3g", "src-1fvsbvv", "src-1m28zw1"]) {
    assert.ok(!reports.some((item) => item.id === id), id);
  }
  for (const id of ["src-13vfu8t", "src-c31jon", "src-web-search-farm-exports-urged-to-prepare-for-united-kingdom-d394"]) {
    assert.ok(reports.some((item) => item.id === id), id);
  }
  const plan = contents.find((item) => item.id === "src-kr2sdj")!;
  const copy = { ...plan, id: "recollected-accounting-plan" };
  assert.deepEqual(createRegulationLookup([copy])("biodiversity", 8, "recent-updates"), []);
  assert.equal(createRegulationLookup([copy])("biodiversity", 8).length, 1);
  const nature = { ...copy, title: "关于征求生物多样性披露准则意见的通知", titleZh: "关于征求生物多样性披露准则意见的通知" };
  assert.equal(createRegulationLookup([nature])("biodiversity", 8, "recent-updates").length, 1);
  assert.equal(createRegulationLookup([{ ...nature, pipeline: { ...nature.pipeline!, score: 0 } }])("biodiversity", 8, "recent-updates").length, 0);
});

test("world sprite is fingerprinted, complete and independently cacheable", () => {
  const svg = readFileSync(`public${asset.src}`, "utf8");
  assert.ok(asset.src.includes(createHash("sha256").update(svg).digest("hex").slice(0, 12)));
  assert.equal(new Set(asset.countryIds).size, 256);
  assert.deepEqual([...svg.matchAll(/id="country-([a-z][a-z0-9-]*)"/g)].map((match) => match[1]), asset.countryIds);
  assert.ok(svg.includes(`viewBox="${asset.viewBox}"`));
});
