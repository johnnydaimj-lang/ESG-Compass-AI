import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import type { ContentItem } from "../lib/contracts/content";
import { collectKnowledgeReviewCandidates } from "../lib/knowledge-monitor";
import { activityEventLinks, groupActivityConferences, resolveKnowledgeActivities } from "../lib/knowledge-activities";

const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const item: ContentItem = read("data/publication/contents.json").find((x: ContentItem) => x.id === "src-nying");
const raw = read("data/knowledge-activities.json");
// Synthetic successful downloads belong to this relationship scenario. Live
// download failures are covered separately and must not rewrite its inputs.
const checks = { version: 1, checks: raw.entries.filter((entry: any) => entry.kind === "report").map((entry: any) => ({
  url: entry.report.downloadUrl, finalUrl: entry.report.downloadUrl,
  checkedOn: "2026-12-11", anonymous: true, httpStatus: 200,
  contentType: "application/pdf", bytes: 1024, pdfSignature: true, sha256: "a".repeat(64),
})) };

test("report launched at a conference enters daily review without changing publication or review status", () => {
  const first = collectKnowledgeReviewCandidates([item], [], [], "2026-12-11");
  assert.ok(first[0].candidateZoneIds?.includes("esg-events"));
  assert.equal(first[0].status, "pending_primary_review");
  assert.equal(first[0].publishedAt, item.publishedAt);
  assert.equal(first[0].discoveredOn, "2026-12-11");
  assert.deepEqual(collectKnowledgeReviewCandidates([item], [], first, "2026-12-11"), first);
  const reviewed = first.map(entry => ({ ...entry, status: "reviewed" as const }));
  assert.equal(collectKnowledgeReviewCandidates([item], [], reviewed, "2026-12-11")[0].status, "reviewed");
  const procedural = { ...item, title: "UN Water Conference attendance announcement", titleZh: "联合国水事会议参会预告", summary: "Attendance announcement", summaryZh: "代表团将出席联合国水事会议，会议议程及嘉宾名单公布。" };
  assert.equal(collectKnowledgeReviewCandidates([procedural], [], [], "2026-12-11").some(x => x.candidateZoneIds?.includes("esg-events")), false);
});

test("reviewed water conference report links both views by exact source and preserves actual activity date", () => {
  const entries = resolveKnowledgeActivities(raw, checks, "2026-12-11");
  const water = entries.find(entry => entry.id === "un-water-glo3-2026");
  assert.ok(water);
  assert.equal(groupActivityConferences(entries)[0].event, water.event);
  assert.equal(water.eventDate, "2026-12-10");
  assert.deepEqual(activityEventLinks(entries, [item])[water.id], [{ id: item.id, title: item.titleZh }]);
  assert.deepEqual(activityEventLinks(entries, [{ ...item, articleUrl: "https://example.com/same-topic" }])[water.id], []);
  assert.deepEqual(activityEventLinks(entries, [{ ...item, pipeline: { ...item.pipeline!, score: 0 } }])[water.id], []);
  const failed = structuredClone(checks);
  failed.checks.find((x: any) => x.url === water.report!.downloadUrl).error = "Download failed";
  assert.equal(resolveKnowledgeActivities(raw, failed, "2026-12-11").some(x => x.id === water.id), false);
});
