import type { KnowledgeOfficialReading, ResolvedKnowledgePolicy } from "./knowledge-policy";
import { sourceKey } from "./policy-context";

export interface KnowledgeSystemSection { title: string; description: string; policyIds: string[] }
export interface KnowledgeSystemRelation { from: string; to: string; note: string; sourceUrl: string; issuerHost: string; reviewedOn: string; evidenceLocator: string }
export interface KnowledgeSystem {
  id: string; zoneId: string; region: string; issuer: string; role: string; summary: string;
  reviewedOn: string; sections: KnowledgeSystemSection[]; relationships: KnowledgeSystemRelation[];
  contextSource?: KnowledgeOfficialReading;
}
const text = (x: unknown): x is string => typeof x === "string" && !!x.trim();
const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const date = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;

// Reading groups are editorial navigation, never inferred legal hierarchy.
export function resolveKnowledgeSystems(raw: unknown, zoneId: string, policies: readonly ResolvedKnowledgePolicy[], asOf: string): KnowledgeSystem[] {
  if (!date(asOf) || !object(raw) || raw.version !== 1 || !Array.isArray(raw.groups)) return [];
  const refs = new Map(policies.filter((p) => p.fresh).map((p) => [p.id, p]));
  const result: KnowledgeSystem[] = [], groupIds = new Set<string>(), assigned = new Set<string>();
  for (const group of raw.groups) {
    if (!object(group) || group.zoneId !== zoneId || !["id", "region", "issuer", "role", "summary"].every((key) => text(group[key]))
      || !date(group.reviewedOn) || group.reviewedOn > asOf || (Date.parse(asOf) - Date.parse(group.reviewedOn)) / 86400000 > 60
      || !Array.isArray(group.sections) || !group.sections.length || groupIds.has(String(group.id))) continue;
    const localIds = new Set<string>();
    const valid = group.sections.every((section) => object(section) && text(section.title) && text(section.description)
      && Array.isArray(section.policyIds) && section.policyIds.length > 0 && section.policyIds.every((id) => {
        if (!text(id) || localIds.has(id) || assigned.has(id)) return false;
        const p = refs.get(id);
        if (!p || p.region !== group.region || p.reviewedOn > String(group.reviewedOn)) return false;
        localIds.add(id); return true;
      }));
    if (!valid) continue;
    const relationships: KnowledgeSystemRelation[] = [];
    for (const link of Array.isArray(group.relationships) ? group.relationships : []) {
      if (!object(link) || !["from", "to", "note", "sourceUrl", "issuerHost", "evidenceLocator"].every((key) => text(link[key]))
        || link.from === link.to || !localIds.has(String(link.from)) || !localIds.has(String(link.to))
        || !date(link.reviewedOn) || link.reviewedOn > group.reviewedOn || (Date.parse(asOf) - Date.parse(link.reviewedOn)) / 86400000 > 60) continue;
      const key = sourceKey(String(link.sourceUrl));
      const source = [refs.get(String(link.from))!, refs.get(String(link.to))!].find((p) => sourceKey(p.sourceUrl) === key && p.issuerHost === link.issuerHost && p.reviewedOn <= String(link.reviewedOn));
      if (!source) continue;
      relationships.push(link as unknown as KnowledgeSystemRelation);
    }
    let contextSource: KnowledgeOfficialReading | undefined;
    const context = group.contextSource;
    if (object(context) && ["title", "sourceUrl", "issuerHost", "evidenceLocator"].every((key) => text(context[key]))
      && date(context.reviewedOn) && context.reviewedOn <= group.reviewedOn && (Date.parse(asOf) - Date.parse(context.reviewedOn)) / 86400000 <= 60) {
      const key = sourceKey(String(context.sourceUrl));
      if (key) {
        const url = new URL(key);
        if (url.protocol === "https:" && url.hostname === context.issuerHost && url.pathname !== "/"
          && [...localIds].some((id) => refs.get(id)!.issuerHost === context.issuerHost)) contextSource = context as unknown as KnowledgeOfficialReading;
      }
    }
    groupIds.add(String(group.id)); localIds.forEach((id) => assigned.add(id));
    result.push({ ...(group as unknown as KnowledgeSystem), relationships, contextSource });
  }
  return result;
}
