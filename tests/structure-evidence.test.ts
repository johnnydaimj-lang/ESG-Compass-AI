import assert from "node:assert/strict";
import test from "node:test";
import type { RawMaterial } from "../lib/contracts/pipeline";
import { factKey, structureMaterial, type ReviewedFactEvidence } from "../lib/pipeline/structure";

const quote = "2026年11月5日，示例公司投运再生炉。";
function material(id = "example"): RawMaterial {
  const content = { id, title: "示例公司投运再生炉", summary: "公告描述设备安排。", sourceName: "媒体报道来源", sourceUrl: "https://news.example.com", articleUrl: "https://company.example.com/release",
    contentType: "行业" as const, region: "全球", publishedAt: "2026-11-06T00:00:00Z", importanceLevel: "中" as const, esgTopic: "废弃物管理" };
  return { ...content, body: quote, content };
}
const evidence: ReviewedFactEvidence = { sourceUrl: "https://company.example.com/release", quote, locator: "正文第1段", reviewer: "editor-test",
  subject: "示例公司", action: "投运", object: "再生炉", occurredAt: "2026-11-05" };

test("publisher and publication date never become invented actor/event date", () => {
  const result = structureMaterial(material());
  assert.equal(result.subject, ""); assert.equal(result.action, ""); assert.equal(result.occurredAt, null);
  assert.equal(result.sourceAttribution, "媒体报道来源"); assert.equal(result.extractionStatus, "unverified");
  assert.notEqual(factKey(result), factKey(structureMaterial(material("another"))));
});
test("source-supported facts require actual original text and matching provenance", () => {
  const result = structureMaterial(material(), evidence);
  assert.equal(result.subject, "示例公司"); assert.equal(result.occurredAt, "2026-11-05"); assert.equal(result.extractionStatus, "source_supported");
  assert.equal(result.evidenceSourceUrl, evidence.sourceUrl);
  assert.equal(result.evidenceQuote, quote);
  assert.equal(result.evidenceReviewer, evidence.reviewer);
  for (const invalid of [{ ...evidence, quote: "不存在的原句" }, { ...evidence, sourceUrl: "https://elsewhere.example.com" }, { ...evidence, reviewer: "" }, { ...evidence, occurredAt: "2027-01-01" }]) {
    assert.equal(structureMaterial(material(), invalid).extractionStatus, "unverified");
  }
});
test("index links and list summaries cannot impersonate original evidence", () => {
  const indexed = material(); indexed.articleUrl = "https://news.google.com/rss/articles/abc";
  assert.equal(structureMaterial(indexed, { ...evidence, sourceUrl: indexed.articleUrl }).extractionStatus, "unverified");
  const list = material(); delete list.body;
  assert.equal(structureMaterial(list, evidence).extractionStatus, "unverified");
});
