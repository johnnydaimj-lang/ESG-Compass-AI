import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import type { ContentItem } from "../lib/contracts/content";
import type { StoryCluster } from "../lib/contracts/pipeline";
import { hotspotPublisher, selectHotspots, HOTSPOT_RULE_VERSION } from "../lib/hotspots";

const now = new Date("2026-12-08T12:00:00Z");
function item(id: string, host: string, patch: Partial<ContentItem> = {}): ContentItem {
  return { id, title: `Regulator announces climate reporting obligations for listed companies ${id}`,
    titleZh: `监管机构调整企业气候报告要求${id}`, summary: "The new requirements cover emissions and reporting boundaries.",
    summaryZh: "适用上市公司须按新的报告范围整理温室气体数据，相关安排明确了报告期间和内部责任，具体实施日期以原始文件为准。",
    contentType: "政策", region: "全球", importanceLevel: "高", esgTopic: "气候风险",
    sourceName: host, sourceUrl: `https://${host}/`, articleUrl: `https://${host}/news/${id}`,
    publishedAt: "2026-12-08T10:00:00Z", recommended: true,
    pipeline: { score: 80, scoreStatus: "scored", scorePass: true, scoreThreshold: 75, sourceTier: "T2", storyId: "story-test", heat: 99, tags: [], pipelineVersion: "test" }, ...patch };
}
function story(items: ContentItem[]): StoryCluster {
  return { id: "story-test", rootId: items[0].id, title: "旧的英文或不合格标题", digest: "old", latest: "old",
    memberIds: items.map(i => i.id), facts: [], participants: items.map(i => i.sourceName), heat: 999,
    firstPublishedAt: items[0].publishedAt, latestPublishedAt: items.at(-1)!.publishedAt,
    trend: "up", trendPct: 800, badges: ["surge"],
    relations: items.map(i => ({memberId: i.id, relation: "SAME_OCCURRENCE", confidence: 0.98})) };
}
function run(items: ContentItem[], at = now) { return selectHotspots([story(items)], items, at); }

test("discovery feeds and missing direct articles cannot manufacture a second publisher", () => {
  const a = item("a", "eco-business.com");
  const search = item("b", "news.google.com", {sourceName: "PwC ESG 检索"});
  assert.equal(hotspotPublisher(search), undefined);
  assert.deepEqual(run([a, search]), []);
  assert.deepEqual(run([a, item("b", "example.org", {articleUrl: undefined})]), []);
  assert.equal(hotspotPublisher(item("c", "example.org", {articleUrl: "https://example.org/"})), undefined);
  assert.equal(hotspotPublisher(item("d", "example.org", {articleUrl: "javascript:alert(1)"})), undefined);
  assert.equal(hotspotPublisher(item("e", "mp.weixin.qq.com")), undefined);
});

test("subdomains and multi-level public suffixes resolve to publishing sites", () => {
  assert.deepEqual(run([item("a", "www.example.co.uk"), item("b", "news.example.co.uk")]), []);
  assert.equal(run([item("a", "example.co.uk"), item("b", "another.co.uk")]).length, 1);
  assert.equal(hotspotPublisher(item("a", "one.blogspot.com"))?.key, "one.blogspot.com");
});

test("verbatim titles, syndicated bodies and transitive aliases do not add attention", () => {
  const a = item("a", "example.com");
  const b = item("b", "another.org", {title: a.title});
  assert.deepEqual(run([a, b]), []);
  const body = "原始报道明确了具体适用范围和实施责任，企业需要整理核算依据。".repeat(15);
  assert.deepEqual(run([{...a, body}, {...item("b", "another.org"), body}]), []);
  const c = item("c", "news.another.org");
  assert.deepEqual(run([a, b, c]), []);
});

test("multiple low-value events cannot bypass existing selection or public gates", () => {
  const items = [item("a", "example.com", {recommended: false}), item("b", "another.org", {recommended: false})];
  assert.deepEqual(run(items), []);
  const a = item("a", "example.com"); const b = item("b", "another.org");
  assert.deepEqual(run([a, {...b, pipeline: {...b.pipeline!, score: 29}}]), []);
  assert.deepEqual(run([a, {...b, pipeline: {...b.pipeline!, scoreStatus: "unavailable"}}]), []);
  assert.deepEqual(run([a, {...b, summaryZh: "" , summary: "No Chinese summary"}]), []);
});

test("qualified multi-site event links to a selected Chinese report without invented growth", () => {
  const a = item("a", "example.com", {recommended: false});
  const b = item("b", "another.org");
  const before = JSON.stringify([a,b]); const [hot] = run([a,b]);
  assert.equal(hot.rootId, "b"); assert.equal(hot.title, b.titleZh);
  assert.equal(hot.participants.length, 2); assert.ok(hot.heat > 0);
  assert.equal(hot.hotspotRuleVersion, HOTSPOT_RULE_VERSION);
  assert.equal(hot.trend, "unknown"); assert.equal(hot.trendPct, null); assert.deepEqual(hot.badges, []);
  assert.equal(JSON.stringify([a,b]), before, "scores, public events and original attribution remain unchanged");
});

test("old, future and invalid dates expire at read time; repeated channel copies do not refresh age", () => {
  const a = item("a", "example.com"); const b = item("b", "another.org");
  assert.deepEqual(run([a,b], new Date("2026-12-10T10:00:01Z")), []);
  for (const publishedAt of ["2026-12-09T00:00:00Z", "invalid"]) assert.deepEqual(run([a,{...b,publishedAt}]), []);
  assert.deepEqual(run([a,b], new Date("invalid")), []);
  const sameSite = item("c", "news.example.com", {publishedAt: "2026-12-08T11:59:00Z"});
  assert.equal(run([a,b,sameSite])[0].heat, run([a,b])[0].heat);
  const old = {...a, publishedAt: "2026-12-01T10:00:00Z"};
  const reimport = {...a, id: "duplicate", publishedAt: "2026-12-08T11:00:00Z"};
  assert.deepEqual(run([old,b,reimport]), [], "duplicate timestamps cannot revive old publication");
});

test("broad topical clusters cannot be promoted to the same concrete event", () => {
  const items=[item("a", "example.com"),item("b", "another.org")]; const cluster=story(items);
  cluster.relations[1].relation="SAME_STORY";
  assert.deepEqual(selectHotspots([cluster],items,now),[]);
});

test("actual Eco-Business / PwC-search regression fails even with hypothetical selection flags", () => {
  const contents: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
  const records = ["src-1eqnv2a", "src-5mvl3s"].map(id => contents.find(i => i.id === id)!);
  assert.ok(records.every(Boolean));
  assert.deepEqual(run(records), []);
  const selected=records.map(i=>({...i,recommended:true,pipeline:{...i.pipeline!,score:80,scorePass:true}}));
  assert.deepEqual(run(selected), []);
});
