import type { ResolvedKnowledgePolicy } from "./knowledge-policy";
import { sourceKey } from "./policy-context";

export interface KnowledgeLearning {
  id: string; kind: "warning" | "customer" | "practice"; title: string; summary: string;
  scope: string; action: string; boundary: string; stage: string; sourceDate?: string;
  zoneIds: string[]; countryIds: string[]; evidenceIds: string[]; systemIds?: string[]; policyIds?: string[];
  reviewedOn: string; reviewMethod: "assistant_source_check";
  sources: { id: string; title: string; issuer: string; href: string; locator: string }[];
}
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const short = (v: unknown): v is string => typeof v === "string" && !!v.trim() && v.length <= 420;
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(short) && new Set(v).size === v.length;
const date = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;

// Explicitly reviewed learning material, independent of article scores and clusters.
export function resolveKnowledgeLearning(raw: unknown, zoneId: string, policies: readonly ResolvedKnowledgePolicy[], asOf: string): KnowledgeLearning[] {
  if (!date(asOf) || !object(raw) || raw.version !== 1 || !Array.isArray(raw.entries)) return [];
  const refs = new Map(policies.filter((p) => p.fresh).map((p) => [p.id, p]));
  const seen = new Set<string>(), result: KnowledgeLearning[] = [];
  for (const entry of raw.entries) {
    if (!object(entry) || !["id", "title", "summary", "scope", "action", "boundary", "stage"].every((key) => short(entry[key]))
      || !["warning", "customer", "practice"].includes(String(entry.kind)) || !strings(entry.zoneIds) || !entry.zoneIds.includes(zoneId)
      || !strings(entry.countryIds) || !entry.countryIds.every((id) => /^[a-z]{2}$/.test(id))
      || !strings(entry.evidenceIds) || !entry.evidenceIds.length || !entry.evidenceIds.every((id) => refs.has(id))
      || !date(entry.reviewedOn) || entry.reviewedOn > asOf || (Date.parse(asOf) - Date.parse(entry.reviewedOn)) / 86400000 > 60
      || entry.reviewMethod !== "assistant_source_check" || seen.has(String(entry.id))
      || (entry.systemIds !== undefined && !strings(entry.systemIds)) || (entry.policyIds !== undefined && !strings(entry.policyIds))) continue;
    if (entry.sourceDate !== undefined) {
      if (typeof entry.sourceDate !== "string" || !/^\d{4}(?:-\d{2})?(?:-\d{2})?$/.test(entry.sourceDate)) continue;
      const expanded = entry.sourceDate.length === 4 ? entry.sourceDate + "-01-01" : entry.sourceDate.length === 7 ? entry.sourceDate + "-01" : entry.sourceDate;
      if (!date(expanded) || expanded > entry.reviewedOn) continue;
    }
    const sources = entry.evidenceIds.map((id) => refs.get(id)!);
    if (sources.some((p) => p.reviewedOn > String(entry.reviewedOn) || !sourceKey(p.sourceUrl))) continue;
    seen.add(String(entry.id));
    result.push({ ...(entry as unknown as KnowledgeLearning), sources: sources.map((p) => ({ id: p.id, title: p.title, issuer: p.issuer, href: p.sourceUrl, locator: p.evidenceLocator })) });
  }
  return result;
}

export function selectKnowledgeLearning(entries: readonly KnowledgeLearning[], selected: string, countryId?: string) {
  return entries.filter((entry) => selected === "全球" || (selected === "中国" ? entry.countryIds.some((id) => ["cn", "hk", "mo", "tw"].includes(id)) : !!countryId && entry.countryIds.includes(countryId)));
}
