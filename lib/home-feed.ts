import type { ContentItem } from "./contracts/content";
import type { Zone } from "./zones-data";
import { getCurrentReadingLead } from "./reading-copy";

export type HomeZone = Pick<Zone, "id" | "name" | "eventIds">;

// Keep original-language search, quality gates and card ranking intact. Full
// articles, impact workpapers and extraction evidence belong on detail pages.
const HOME_FIELDS = [
  "id", "title", "titleZh", "summary", "summaryZh", "contentType", "region",
  "publishedAt", "importanceLevel", "sourceName", "sourceUrl", "articleUrl",
  "esgTopic", "sourceRefs", "aiDraft", "publicationHold", "recommended", "whyMatters",
  "recommendReason", "journalName", "citationCount", "academicScore", "academicExcluded",
] as const satisfies readonly (keyof ContentItem)[];

export function toHomeFeedItem(item: ContentItem): ContentItem {
  const card: ContentItem = Object.fromEntries(
    HOME_FIELDS.filter((key) => item[key] !== undefined).map((key) => [key, item[key]]),
  ) as Pick<ContentItem, (typeof HOME_FIELDS)[number]>;
  if (card.titleZh === card.title) delete card.titleZh;
  if (card.summaryZh === card.summary) delete card.summaryZh;
  const lead = getCurrentReadingLead(item);
  if (lead) card.leadZh = lead;
  if (item.pipeline) {
    const { fact: _fact, promptVersion: _promptVersion, ...pipeline } = item.pipeline;
    card.pipeline = pipeline;
  }
  return card;
}

export function toHomeZone({ id, name, eventIds }: Zone): HomeZone {
  return { id, name, eventIds };
}
