import assert from "node:assert/strict";
import test from "node:test";

import type { ContentItem } from "../lib/contracts/content";
import { collapseByStory, isFeedEligible } from "../lib/feed-policy";
import { buildDailyReport } from "../lib/pipeline/daily";

function item(
  id: string,
  score: number,
  sourceName: string,
  storyId?: string,
  publishedAt = "2026-10-28T00:00:00.000Z"
): ContentItem {
  return {
    id,
    title: id,
    titleZh: `测试事件${id}`,
    summary: `这条内容提供了区别于标题的具体事实、影响范围与后续安排，可用于公开列表测试。`,
    contentType: "政策",
    region: "全球",
    publishedAt,
    importanceLevel: "中",
    sourceName,
    sourceUrl: "https://example.com",
    esgTopic: "合规与监管",
    recommended: false,
    pipeline: {
      score,
      scoreThreshold: 75,
      scorePass: false,
      sourceTier: "T1",
      storyId: storyId || id,
      heat: 0,
      tags: [],
      pipelineVersion: "test",
    },
  };
}

test("source review holds exclude high-scoring items without changing scores or dates", () => {
  const held = item("held", 82, "Publisher", undefined, "2026-12-14T00:00:00Z");
  held.recommended = true;
  assert.equal(isFeedEligible(held), true);
  held.publicationHold = { reason: "source_date_conflict", reviewedOn: "2026-12-14", evidenceUrl: "https://example.com/original", note: "Publisher and discovery dates differ" };
  const before = JSON.stringify(held);
  assert.equal(isFeedEligible(held), false);
  const report = buildDailyReport([held, item("valid", 60, "Other", undefined, held.publishedAt)], [], new Date("2026-12-14T12:00:00Z"));
  assert.equal(report.sections.flatMap(section => section.items).some(entry => entry.id === held.id), false);
  assert.equal(JSON.stringify(held), before); assert.equal(held.pipeline!.score, 82);
});

test("日报按上海午夜分组且不改写原始发布时间", () => {
  const older = item("older", 60, "A", undefined, "2026-11-27T15:59:59Z");
  const midnight = item("midnight", 60, "A", undefined, "2026-11-27T16:00:00Z");
  const offset = item("offset", 60, "B", undefined, "2026-11-28T01:00:00+08:00");
  const report = buildDailyReport([older, midnight, offset], [], new Date("2026-11-28T12:00:00Z"));
  assert.equal(report.date, "2026-11-28");
  const entries = report.sections.flatMap(section => section.items);
  assert.deepEqual(entries.map(x => x.id).sort(), ["midnight", "offset"]);
  assert.equal(entries.find(x => x.id === "midnight")!.publishedAt, midnight.publishedAt);
});

test("低分内容即使多源聚类也不进入公开列表", () => {
  const single = item("low-single", 20, "Source A");
  const multiA = item("low-a", 20, "Source A", "story-multi");
  const multiB = item("low-b", 22, "Source B", "story-multi", "2026-10-28T01:00:00.000Z");

  assert.equal(isFeedEligible(single), false);
  assert.equal(isFeedEligible(multiA), false);
  assert.equal(isFeedEligible(multiB), false);
  assert.equal(isFeedEligible(item("threshold", 30, "Source A")), true);
  assert.equal(isFeedEligible(item("overflow", 101, "Source A")), false);
  assert.equal(isFeedEligible(item("fraction", 75.5, "Source A")), false);
  const unavailable = item("pending", 90, "Source A");
  unavailable.pipeline!.scoreStatus = "unavailable";
  assert.equal(isFeedEligible(unavailable), false);
  assert.equal(isFeedEligible({ ...single, pipeline: undefined }), false);
});

test("标题复述或摘要过短的条目不进入公开列表", () => {
  const substantive = item("substantive", 60, "Source A");
  const titleEcho = {
    ...substantive,
    titleZh: "某机构发布新的可持续披露规则",
    summaryZh: "某机构发布新的可持续披露规则。",
  };
  const tooShort = {
    ...substantive,
    titleZh: "某机构发布新的可持续披露规则",
    summaryZh: "新规发布。",
  };
  const firstPerson = {
    ...substantive,
    titleZh: "某机构发布新的可持续披露规则",
    summaryZh: "我们梳理了规则适用范围、实施时间以及企业需要完成的披露准备。",
  };
  const metaCommentary = {
    ...substantive,
    titleZh: "某机构发布新的可持续披露规则",
    summaryZh: "某机构发布新的可持续披露规则。现有中文摘要仅说明该宣布，未提供具体实施安排。",
  };
  const englishOnly = {
    ...substantive,
    titleZh: "Company launches a sustainability programme",
    summaryZh: "The company launched a programme covering suppliers and operational emissions across its manufacturing network.",
  };
  const tooLong = {
    ...substantive,
    titleZh: "某企业启动供应链减碳计划",
    summaryZh: `某企业启动供应链减碳计划，${"覆盖制造与物流环节。".repeat(30)}`,
  };

  assert.equal(isFeedEligible(substantive), true);
  assert.equal(isFeedEligible(titleEcho), false);
  assert.equal(isFeedEligible(tooShort), false);
  assert.equal(isFeedEligible(firstPerson), false);
  assert.equal(isFeedEligible(metaCommentary), false);
  assert.equal(isFeedEligible(englishOnly), false);
  assert.equal(isFeedEligible(tooLong), false);
});

test("周期性汇编即使分数和摘要合格也不进入公开列表", () => {
  const roundup = item("roundup", 80, "ESG Today");
  roundup.title = "ESG Today: Week in Review";
  roundup.titleZh = "ESG 今日：一周回顾";
  roundup.summaryZh = "本期汇总全球气候政策、企业减排和可持续金融领域的多项进展。";
  assert.equal(isFeedEligible(roundup), false);
});

test("同一故事簇只保留一个代表条目，优先最早发布", () => {
  const earliest = item("earliest", 20, "Source A", "story-1");
  const later = item("later", 22, "Source B", "story-1", "2026-10-28T01:00:00.000Z");
  const collapsed = collapseByStory([later, earliest]);

  assert.equal(collapsed.length, 1);
  assert.equal(collapsed[0].id, "earliest");
});

test("日报只保留达到公开门槛的内容", () => {
  const low = item("low", 20, "Source A");
  const high = item("high", 80, "Source B");
  const report = buildDailyReport([low, high], [], new Date("2026-10-28T12:00:00.000Z"));

  assert.deepEqual(report.highlights, [], "普通收录不因日报配额自动成为重点");
  assert.deepEqual(report.sections.flatMap((section) => section.items).map((entry) => entry.id), ["high"]);
});

