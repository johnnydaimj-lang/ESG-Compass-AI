import type { ContentItem } from "./contracts/content";
import { sourceKey } from "./policy-context";

export interface PrimaryAdoption {
  contentId: string;
  discoveryUrl: string;
  reviewedOn: string;
  evidenceLocator: string;
  sourceId: string;
  primary: ContentItem;
  archivedDiscovery?: ContentItem;
}

// Reviewed replacements contain independently prepared source text and scoring.
// The original media snapshot remains available for internal provenance.
export function adoptPrimaryContents(items: ContentItem[], adoptions: PrimaryAdoption[], asOf: string): ContentItem[] {
  const accepted = new Map<string, PrimaryAdoption>();
  for (const adoption of adoptions) {
    const primary = adoption.primary;
    if (!primary || primary.id !== adoption.contentId || !adoption.evidenceLocator?.trim()
      || !adoption.sourceId || !/^\d{4}-\d{2}-\d{2}$/.test(adoption.reviewedOn)
      || adoption.reviewedOn > asOf || !Number.isFinite(Date.parse(primary.publishedAt))
      || primary.publishedAt.slice(0, 10) > adoption.reviewedOn) continue;
    try {
      const url = new URL(primary.articleUrl || primary.sourceUrl);
      if (url.protocol !== "https:" || url.username || url.password || url.pathname === "/"
        || sourceKey(url.href) === sourceKey(adoption.discoveryUrl)) continue;
    } catch { continue; }
    if (accepted.has(adoption.contentId)) throw new Error("Duplicate primary adoption");
    accepted.set(adoption.contentId, adoption);
  }
  return items.map((item) => {
    const adoption = accepted.get(item.id);
    if (!adoption || item.publicationHold) return item;
    const url = sourceKey(item.articleUrl || item.sourceUrl);
    return url === sourceKey(adoption.discoveryUrl)
      || url === sourceKey(adoption.primary.articleUrl || adoption.primary.sourceUrl)
      ? adoption.primary : item;
  });
}
