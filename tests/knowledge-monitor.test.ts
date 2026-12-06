import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { collectKnowledgeReviewCandidates } from "../lib/knowledge-monitor";
import { isFeedEligible } from "../lib/feed-policy";
import type { ContentItem } from "../lib/contracts/content";
import { resolveKnowledgeEvidence } from "../lib/knowledge-policy";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import WorldMapSection from "../components/WorldMapSection";
import KnowledgeTopicBrowser from "../components/KnowledgeTopicBrowser";
import KnowledgeLibrary from "../components/KnowledgeLibrary";
import { resolveRegionalInsights } from "../lib/knowledge-regional-insights";

const items: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
const data = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
const ref = resolveKnowledgeEvidence(data, "esg-disclosure", "2026-12-03");

test("daily discovery preserves reviewed state, detects material changes and never edits reference data", () => {
  const base = items.find(isFeedEligible)!;
  const candidate = { ...base, id: "disclosure-test", title: "SEC climate disclosure", titleZh: "SEC提出气候披露修订", summaryZh: "SEC公布披露修订方案，尚需后续规则核对。", region: "美国", publishedAt: "2026-12-02T12:00:00Z" };
  const before = JSON.stringify(data);
  const first = collectKnowledgeReviewCandidates([candidate], ref.policies, [], "2026-12-03");
  assert.equal(first.length, 1); assert.equal(first[0].status, "pending_primary_review");
  assert.ok(first[0].reviewTargets.includes("us-sec-climate-rescission-2026"));
  const reviewed = [{ ...first[0], status: "reviewed" as const }];
  assert.deepEqual(collectKnowledgeReviewCandidates([candidate], ref.policies, reviewed, "2026-12-03"), reviewed);
  const changed = collectKnowledgeReviewCandidates([{ ...candidate, summaryZh: candidate.summaryZh + "原文材料更新。" }], ref.policies, reviewed, "2026-12-03");
  assert.equal(changed.length, 2); assert.ok(changed.some((item) => item.status === "pending_primary_review"));
  const changedBody = collectKnowledgeReviewCandidates([{ ...candidate, body: "Revised original disclosure material" }], ref.policies, reviewed, "2026-12-03");
  assert.equal(changedBody.length, 2);
  for (const patch of [{ title: "Ordinary product launch", titleZh: "新品上市", summary: "Product", summaryZh: "普通产品更新" }, { publishedAt: "2026-12-05T12:00:00Z" }, { pipeline: { ...base.pipeline!, score: 29 } }]) {
    assert.deepEqual(collectKnowledgeReviewCandidates([{ ...candidate, ...patch }], ref.policies, [], "2026-12-03"), []);
  }
  assert.equal(JSON.stringify(data), before);
});

test("cross-topic signals route a lead without turning it into legal evidence", () => {
  const base = items.find(isFeedEligible)!;
  const item = {
    ...base, id: "policy-lead-test", title: "EU forced labour import ban", titleZh: "欧盟强迫劳动产品禁令执行准备",
    summary: "EU regulators publish a draft on forced labour supply chain investigations.",
    summaryZh: "欧盟公布供应链强迫劳动风险调查的筹备材料，具体实施要求仍待核对。",
    region: "欧盟", publishedAt: "2026-12-06T12:00:00Z",
  };
  const [candidate] = collectKnowledgeReviewCandidates([item], data.policies, [], "2026-12-07");
  assert.deepEqual(candidate.candidateZoneIds, ["sustainable-supply-chain", "labor-human-rights"]);
  assert.ok(candidate.reviewTargets.includes("eu-forced-labour-2024-3015"));
  assert.equal(candidate.status, "pending_primary_review");
});

test("global catalogue uses progressive disclosure without a nested scroll region", () => {
  const html = renderToStaticMarkup(createElement(KnowledgeLibrary, { policies: ref.policies, selected: "全球" }));
  assert.equal([...html.matchAll(/id="policy-/g)].length, 6);
  assert.ok(html.includes("查看更多资料") && !html.includes("overflow-y-auto"));
  assert.ok(html.includes(`查看更多资料（${ref.policies.length - 6}）`));
  assert.doesNotMatch(html, /先浏览核心资料|适用范围与状态以原文为准/);
  assert.ok(!html.includes("接通全球自动监测") && !html.includes("时间线只采用"));
  const insights = resolveRegionalInsights(data, "esg-disclosure", ref.policies, "2026-12-03");
  const topic = renderToStaticMarkup(createElement(KnowledgeTopicBrowser, { regions: [], zoneId: "esg-disclosure", zoneName: "ESG信息披露", policies: ref.policies, trends: ref.trends, insights }));
  assert.ok(topic.includes("全球ESG信披观察") && topic.includes("近期动态 · 全球"));
  assert.ok(topic.includes("气候披露口径逐步接轨") && topic.includes("鉴证方法走向统一"));
  assert.doesNotMatch(topic, /东进西退/);
});
