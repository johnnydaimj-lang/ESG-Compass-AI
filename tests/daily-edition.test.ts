import assert from "node:assert/strict";
import test from "node:test";
import type { ContentItem } from "../lib/contracts/content";
import type { StoryCluster } from "../lib/contracts/pipeline";
import { buildDailyReport, dailyReadingSections, sanitizeDailyReport } from "../lib/pipeline/daily";

const at = new Date("2026-12-10T10:00:00Z");
function item(id: string, overrides: Partial<ContentItem> = {}): ContentItem {
  return { id, title: `Original report ${id}`, titleZh: `企业披露供应链减排新安排${id}`,
    summary: "企业要求主要制造供应商建立排放清单，披露核算边界与执行时间，并将后续检查结果纳入供应商管理流程。",
    contentType: "行业", region: "全球", esgTopic: "供应链", importanceLevel: "中", sourceName: "发布方",
    sourceUrl: "https://example.org/", articleUrl: `https://example.org/reports/${id}`,
    publishedAt: "2026-12-10T02:00:00Z", recommended: false,
    pipeline: { score: 60, scoreThreshold: 75, scorePass: false, sourceTier: "T2", storyId: "s",
      heat: 0, tags: [], pipelineVersion: "test" }, ...overrides };
}
function story(relations: StoryCluster["relations"]): StoryCluster {
  return { id: "s", rootId: "a", title: "故事", digest: "故事摘要", latest: "进展",
    memberIds: ["a", "b", "c"], facts: [], participants: [], heat: 99,
    firstPublishedAt: "2026-12-10T02:00:00Z", latestPublishedAt: "2026-12-10T02:00:00Z", relations };
}
const allIds = (report: ReturnType<typeof buildDailyReport>) => report.sections.flatMap(section => section.items.map(entry => entry.id));

test("daily collapses same occurrences but preserves distinct progress in one story", () => {
  const report = buildDailyReport([item("a"), item("b"), item("c")], [story([
    { memberId: "b", relation: "SAME_OCCURRENCE", confidence: 0.98 },
    { memberId: "c", relation: "SAME_STORY", confidence: 0.99 },
  ])], at);
  assert.deepEqual(allIds(report), ["a", "c"]);
  assert.equal(new Set([...report.highlights, ...dailyReadingSections(report).flatMap(s => s.items)].map(i => i.id)).size, 2);
});

test("daily has bounded focus and briefs without weakening scores or inventing reasons", () => {
  const items = Array.from({ length: 18 }, (_, index) => item(String(index)));
  items[17] = item("17", { recommended: true, recommendReason: "企业可据此核对供应商排放数据与合同要求。",
    pipeline: { ...items[17].pipeline!, score: 80, scorePass: true } });
  items[0].recommendReason = "不应显示的历史推荐理由";
  const before = JSON.stringify(items);
  const report = buildDailyReport(items, [], at);
  assert.equal(report.highlights[0].id, "17");
  assert.equal(report.highlights.length, 1);
  assert.equal(allIds(report).length, 12);
  assert.equal(dailyReadingSections(report).flatMap(s => s.items).length, 11);
  assert.ok(report.highlights[0].recommendReason);
  assert.ok(report.sections.flatMap(s => s.items).every(i => i.id === "17" || !i.recommendReason));
  assert.equal(JSON.stringify(items), before);
});

test("daily rejects future or invalid dates and retains actual edition date", () => {
  const report = buildDailyReport([item("old", { publishedAt: "2026-12-09T00:00:00Z" }),
    item("future", { publishedAt: "2026-12-11T00:00:00Z" }), item("bad", { publishedAt: "not-a-date" })], [], at);
  assert.equal(report.date, "2026-12-09");
  assert.deepEqual(allIds(report), ["old"]);
  assert.equal(buildDailyReport([], [], at).date, "2026-12-10");
});

test("daily deduplicates source URLs without treating the same publisher as one event", () => {
  const a = item("a"), b = item("b", { articleUrl: a.articleUrl });
  assert.deepEqual(allIds(buildDailyReport([a, b, item("c")], [], at)), ["a", "c"]);
});

test("read-time daily removes withdrawn and wrong-day references without introducing new events", () => {
  const a = item("a", { recommended: true, recommendReason: "这项安排明确了制造供应商排放数据的核算边界及核查方式。",
    pipeline: { ...item("a").pipeline!, score: 80, scorePass: true } }), b = item("b"), c = item("c");
  const stored = buildDailyReport([a, b], [], at);
  b.pipeline!.score = 20;
  const revised = sanitizeDailyReport(stored, [a, b, c], []);
  assert.deepEqual(allIds(revised), ["a"]);
  assert.deepEqual(revised.highlights.map(i => i.id), ["a"]);
  const moved = { ...a, publishedAt: "2026-12-09T00:00:00Z" };
  assert.equal(sanitizeDailyReport(stored, [moved, b, c], []).highlights.length, 0);
});

test("daily does not promote a stale or unverified cluster into a hotspot", () => {
  const report = buildDailyReport([item("a"), item("b")], [story([])], at);
  assert.deepEqual(report.stories, []);
});

test("daily focus has no minimum quota and is capped at three existing curated items", () => {
  const items = Array.from({ length: 5 }, (_, i) => item(`curated-${i}`, { recommended: true,
    recommendReason: "这项安排明确了制造供应商排放数据的核算边界及核查方式。",
    pipeline: { ...item("a").pipeline!, score: 80, scorePass: true } }));
  assert.equal(buildDailyReport(items, [], at).highlights.length, 3);
  assert.equal(buildDailyReport([item("ordinary")], [], at).highlights.length, 0);
});

test("legacy highlights and sections use one representative for the same occurrence", () => {
  const a = item("a", { recommended: true, recommendReason: "这项安排明确了制造供应商排放数据的核算边界及核查方式。",
    pipeline: { ...item("a").pipeline!, score: 80, scorePass: true } });
  const b = item("b", { recommended: true, recommendReason: a.recommendReason, pipeline: { ...a.pipeline!, score: 85 } });
  const raw = buildDailyReport([a, b], [], at);
  raw.highlights = raw.highlights.filter(i => i.id === "a");
  const revised = sanitizeDailyReport(raw, [a, b], [story([{ memberId: "b", relation: "SAME_OCCURRENCE", confidence: 0.98 }])]);
  assert.deepEqual(revised.highlights.map(i => i.id), ["b"]);
  assert.deepEqual(dailyReadingSections(revised), []);
});
