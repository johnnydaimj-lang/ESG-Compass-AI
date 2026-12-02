import { sourceKey } from "./policy-context";
import { CHINA_REGIONS, normalizeRegion, validChinaJurisdiction } from "./world-regions";
import type { ResolvedKnowledgePolicy } from "./knowledge-policy";

export function selectKnowledgePolicies(policies: readonly ResolvedKnowledgePolicy[], region: string, countryId?: string) {
  const selected = normalizeRegion(region);
  return policies.filter((policy) => {
    if (!validChinaJurisdiction(policy.region, policy.countryIds)) return false;
    if (region === "中国") return (CHINA_REGIONS as readonly string[]).includes(normalizeRegion(policy.region));
    if (selected === "全球") return true;
    if ((CHINA_REGIONS as readonly string[]).includes(selected)) return normalizeRegion(policy.region) === selected;
    return normalizeRegion(policy.region) === selected || Boolean(countryId && policy.countryIds.includes(countryId));
  });
}

export interface KnowledgeTimelineEntry {
  id: string; policy: ResolvedKnowledgePolicy; date: string;
  label: string; change: string; sourceUrl: string;
}

// Only reviewed publication/evolution dates belong here. Effective dates,
// reporting periods, article dates and review timestamps never create progress.
export function knowledgeTimeline(policies: readonly ResolvedKnowledgePolicy[]): KnowledgeTimelineEntry[] {
  const entries: KnowledgeTimelineEntry[] = [];
  const seen = new Set<string>();
  function add(entry: KnowledgeTimelineEntry) {
    const key = `${entry.date}|${sourceKey(entry.sourceUrl)}|${entry.label}`;
    if (!seen.has(key)) { seen.add(key); entries.push(entry); }
  }
  for (const policy of policies) {
    for (const step of policy.evolution || []) add({
      id: `${policy.id}:${step.id}`, policy, date: step.occurredOn,
      label: { issued: "正式修订发布", amended: "规则修订", consultation_closed: "咨询已结束" }[step.stage],
      change: step.change, sourceUrl: step.sourceUrl,
    });
    const publicationRepresented = policy.evolution?.some((step) =>
      step.occurredOn === policy.publishedOn && step.stage !== "consultation_closed"
      && sourceKey(step.sourceUrl) === sourceKey(policy.sourceUrl));
    if (policy.publishedOn && !publicationRepresented) add({
      id: `${policy.id}:published`, policy, date: policy.publishedOn,
      label: "原文发布", change: policy.summary, sourceUrl: policy.sourceUrl,
    });
  }
  return entries.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
