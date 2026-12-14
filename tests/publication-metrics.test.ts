import assert from "node:assert/strict";
import test from "node:test";
import type { ContentItem } from "../lib/contracts/content";
import { adoptPrimaryContents } from "../lib/primary-adoption";
import { publicPublicationMetrics } from "../lib/publication-metrics";
import { handleStatus } from "../lib/api/v1";

test("reviewed primary eligibility changes public metrics without overwriting the archived discovery", () => {
  const archived: ContentItem = { id: "fixture", title: "Discovery", titleZh: "发现材料", summary: "Discovery", summaryZh: "原始发现材料仅含短标题，保留用于内部追溯。", sourceName: "Media", sourceUrl: "https://media.example/", articleUrl: "https://media.example/story", publishedAt: "2026-12-13T00:00:00Z", contentType: "政策", region: "全球", importanceLevel: "中", esgTopic: "合规与监管", recommended: false, pipeline: { scoreStatus: "scored", score: 10 } as ContentItem["pipeline"] };
  const original = JSON.stringify(archived);
  const primary: ContentItem = { ...archived, title: "Reviewed original", titleZh: "已核对的原始文件", sourceName: "Publisher", sourceUrl: "https://publisher.example/", articleUrl: "https://publisher.example/document", recommended: true, pipeline: { ...archived.pipeline!, score: 80 } };
  const projected = adoptPrimaryContents([archived], [{ contentId: archived.id, discoveryUrl: archived.articleUrl!, reviewedOn: "2026-12-14", evidenceLocator: "Official document", sourceId: "publisher", primary }], "2026-12-14");
  assert.deepEqual(publicPublicationMetrics([archived]), { total: 1, visible: 0, curated: 0 });
  assert.deepEqual(publicPublicationMetrics(projected), { total: 1, visible: 1, curated: 1 });
  assert.equal(JSON.stringify(archived), original);
});

test("deployment metrics and the public status API use the same current reader view", async () => {
  const response = await handleStatus(new Request("http://localhost/api/v1/public/status"), { requireAuth: false });
  const { status } = await response.json();
  const metrics = publicPublicationMetrics();
  assert.equal(status.totalPublished, metrics.total);
  assert.equal(status.totalVisible, metrics.visible);
  assert.equal(status.curated, metrics.curated);
});
