import { createHash } from "node:crypto";
import type { ContentItem } from "./contracts/content";
import { isFeedEligible } from "./feed-policy";
import type { KnowledgePolicy } from "./knowledge-policy";
import { regionDisplayName } from "./world-regions";

export interface KnowledgeReviewCandidate {
  id: string; contentId: string; revision: string; title: string; region: string;
  sourceName: string; sourceUrl: string; publishedAt: string; discoveredOn: string;
  reviewTargets: string[]; status: "pending_primary_review" | "reviewed" | "dismissed";
}

// Discovery is a review queue, never evidence of issuer identity or legal status.
export function collectKnowledgeReviewCandidates(items: readonly ContentItem[], references: readonly KnowledgePolicy[], previous: readonly KnowledgeReviewCandidate[], asOf: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(Date.parse(asOf)) || new Date(asOf).toISOString().slice(0, 10) !== asOf) return [...previous];
  const end = Date.parse(asOf) + 86400000, start = end - 31 * 86400000;
  const candidates = new Map(previous.map((item) => [item.id, item]));
  for (const item of items) {
    const at = Date.parse(item.publishedAt);
    if (!isFeedEligible(item) || !Number.isFinite(at) || at < start || at >= end
      || !/CSRD|ESRS|ISSB|SSBJ|BRSR|PSPK|SB\s?25[13]|可持续.{0,12}(披露|报告|鉴证)|气候.{0,12}(披露|报告)|sustainability.{0,20}(report|disclos|assurance)|climate.{0,20}disclos/i.test(`${item.titleZh || item.title} ${item.summaryZh || item.summary}`)) continue;
    const revision = createHash("sha256").update(JSON.stringify([item.title, item.titleZh, item.summary, item.summaryZh, item.articleUrl, item.sourceUrl, item.body, item.bodyZh])).digest("hex").slice(0, 16);
    const id = `${item.id}:${revision}`;
    if (candidates.has(id)) continue;
    candidates.set(id, { id, contentId: item.id, revision, title: item.titleZh || item.title, region: item.region,
      sourceName: item.sourceName, sourceUrl: item.articleUrl || item.sourceUrl, publishedAt: item.publishedAt, discoveredOn: asOf,
      reviewTargets: references.filter((source) => source.zoneId === "esg-disclosure" && regionDisplayName(source.region) === regionDisplayName(item.region)).map((source) => source.id),
      status: "pending_primary_review" });
  }
  return [...candidates.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id));
}
