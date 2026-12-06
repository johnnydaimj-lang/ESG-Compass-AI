// ESG Compass — 知识专区主题政策聚合（发布快照派生）
// 不再维护静态条目，统一从发布快照中的政策内容实时筛选。

import { getAllContents, type ContentItem } from "./esg-data";
import { getZoneKeywords } from "./zones-store";
import { loadFilterRules } from "./filter-rules";
import { isFeedEligible } from "./feed-policy";

const rules = loadFilterRules();
const REGULATION_TYPES = new Set(rules.regulations?.contentTypes?.length ? rules.regulations.contentTypes : ["政策"]);

// Editorial decisions for the Recent Updates panel, keyed by publication ID.
const DISCLOSURE_REPORT_EXCLUSIONS = new Set([
  "src-kr2sdj", "src-1dpcx1e", "src-1rw4b3g", // The same accounting reform plan.
  "src-101qcvv", // Shanghai energy subsidy.
  "src-9siz54", // UK business and human rights commentary.
]);

function matchesRecentUpdates(zoneId: string, item: ContentItem, keywordMatch: boolean) {
  if (zoneId === "esg-disclosure" && DISCLOSURE_REPORT_EXCLUSIONS.has(item.id)) return false;
  if (zoneId === "labor-human-rights" && item.id === "src-9siz54") return true;
  return keywordMatch;
}

export function knowledgeReportRegion(zoneId: string, item: Pick<ContentItem, "id" | "region">) {
  return zoneId === "labor-human-rights" && item.id === "src-9siz54" ? "英国" : item.region;
}

function contentText(item: ContentItem): string {
  return `${item.title} ${item.titleZh || ""} ${item.summary} ${item.summaryZh || ""} ${item.esgTopic} ${item.region}`.toLowerCase();
}

function isRegulation(item: ContentItem): boolean {
  return REGULATION_TYPES.has(item.contentType);
}

// One request can query several topics without repeating eligibility checks,
// text construction and sorting for each card. No persistent derived cache.
export function createRegulationLookup(contents: readonly ContentItem[]) {
  const candidates = contents.filter((item) => isFeedEligible(item) && isRegulation(item))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .map((item) => ({ item, text: contentText(item) }));
  return (zoneId: string, limit = 8, scope?: "recent-updates"): ContentItem[] => {
    const keywords = getZoneKeywords(zoneId).map((keyword) => keyword.toLowerCase());
    return candidates.filter(({ item, text }) => {
      const keywordMatch = keywords.some((keyword) => text.includes(keyword));
      return scope === "recent-updates" ? matchesRecentUpdates(zoneId, item, keywordMatch) : keywordMatch;
    })
      .slice(0, limit).map(({ item }) => item);
  };
}

export function getRegulationsForZone(zoneId: string, limit = 8, scope?: "recent-updates"): ContentItem[] {
  return createRegulationLookup(getAllContents())(zoneId, limit, scope);
}
