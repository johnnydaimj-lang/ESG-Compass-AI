// ESG Compass — 知识专区主题政策聚合（发布快照派生）
// 不再维护静态条目，统一从发布快照中的政策内容实时筛选。

import { getAllContents, type ContentItem } from "./esg-data";
import { getZoneKeywords } from "./zones-store";
import { loadFilterRules } from "./filter-rules";
import { isFeedEligible } from "./feed-policy";

const rules = loadFilterRules();
const REGULATION_TYPES = new Set(rules.regulations?.contentTypes?.length ? rules.regulations.contentTypes : ["政策"]);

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
  return (zoneId: string, limit = 8): ContentItem[] => {
    const keywords = getZoneKeywords(zoneId).map((keyword) => keyword.toLowerCase());
    return candidates.filter(({ text }) => keywords.some((keyword) => text.includes(keyword)))
      .slice(0, limit).map(({ item }) => item);
  };
}

export function getRegulationsForZone(zoneId: string, limit = 8): ContentItem[] {
  return createRegulationLookup(getAllContents())(zoneId, limit);
}
