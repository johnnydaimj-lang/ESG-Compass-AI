import type { ContentItem } from "./contracts/content";
import { getAllContents } from "./esg-data";
import { isFeedEligible } from "./feed-policy";

// Public metrics use the reviewed reader projection, never the mutation archive.
export function publicPublicationMetrics(contents: readonly ContentItem[] = getAllContents()) {
  const visible = contents.filter(isFeedEligible);
  return { total: contents.length, visible: visible.length, curated: visible.filter(item => item.recommended).length };
}
