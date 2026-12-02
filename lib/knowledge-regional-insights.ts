import type { ResolvedKnowledgePolicy } from "./knowledge-policy";
import { normalizeRegion, regionDisplayName } from "./world-regions";

export interface KnowledgeRegionalInsight {
  id: string; zoneIds: string[]; region: string; title: string; summary: string;
  evidenceIds: string[]; reviewedOn: string;
}

// Editorial interpretations require same-region references in the current topic.
// Cross-market comparisons cannot turn into a local interpretation by keyword match.
export function resolveRegionalInsights(raw: unknown, zoneId: string, policies: readonly ResolvedKnowledgePolicy[], asOf: string): KnowledgeRegionalInsight[] {
  if (!raw || typeof raw !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(Date.parse(asOf)) || new Date(asOf).toISOString().slice(0, 10) !== asOf) return [];
  const input = (raw as { regionalInsights?: unknown }).regionalInsights;
  if (!Array.isArray(input)) return [];
  const sources = new Map(policies.filter((item) => item.fresh).map((item) => [item.id, item]));
  const ids = new Set<string>();
  return input.filter((item): item is KnowledgeRegionalInsight => {
    if (!item || typeof item !== "object" || !["id", "region", "title", "summary"].every((key) => typeof item[key] === "string" && item[key].trim())
      || ids.has(item.id) || !Array.isArray(item.zoneIds) || !item.zoneIds.every((zone: unknown) => typeof zone === "string") || !item.zoneIds.includes(zoneId)
      || typeof item.reviewedOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.reviewedOn)
      || Number.isNaN(Date.parse(item.reviewedOn)) || new Date(item.reviewedOn).toISOString().slice(0, 10) !== item.reviewedOn || item.reviewedOn > asOf
      || !Array.isArray(item.evidenceIds) || !item.evidenceIds.length || !item.evidenceIds.every((id: unknown) => {
        const source = typeof id === "string" ? sources.get(id) : undefined;
        return source && normalizeRegion(source.region) === normalizeRegion(item.region) && source.region !== "全球" && source.reviewedOn <= item.reviewedOn;
      })) return false;
    ids.add(item.id); return true;
  });
}

export function selectRegionalInsights(insights: readonly KnowledgeRegionalInsight[], region: string) {
  return insights.filter((item) => region === "中国" ? regionDisplayName(item.region) === "中国" : normalizeRegion(item.region) === normalizeRegion(region));
}
