import type { ContentItem } from "./contracts/content";
import { isFeedEligible } from "./feed-policy";

export interface ReportDocument {
  contentId: string;
  articleUrl: string;
  articleTitle: string;
  title: string;
  publisher: string;
  issuerHost: string;
  downloadHost?: string;
  landingUrl: string;
  downloadUrl: string;
  language: string;
  checkedOn: string;
  evidenceLocator: string;
}

// Explicitly reviewed associations only; topic matches and sourceRefs are not evidence.
export function resolveReportDocuments(entries: readonly ReportDocument[], item: ContentItem, asOf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date())): ReportDocument[] {
  if (!isFeedEligible(item)) return [];
  return entries.filter((entry) => {
    if (entry.contentId !== item.id || entry.articleUrl !== (item.articleUrl || item.sourceUrl)
      || entry.articleTitle !== item.title || !entry.title.trim() || !entry.publisher.trim()
      || !entry.language.trim() || !entry.evidenceLocator.trim()
      || !/^\d{4}-\d{2}-\d{2}$/.test(entry.checkedOn)
      || !Number.isFinite(Date.parse(entry.checkedOn))
      || new Date(entry.checkedOn).toISOString().slice(0, 10) !== entry.checkedOn || entry.checkedOn > asOf) return false;
    try {
      const landing = new URL(entry.landingUrl), file = new URL(entry.downloadUrl);
      return landing.hostname === entry.issuerHost && file.hostname === (entry.downloadHost || entry.issuerHost)
        && [landing, file].every((url) => url.protocol === "https:"
          && !url.username && !url.password && !url.port && url.pathname !== "/") && /\.pdf$/i.test(file.pathname);
    } catch { return false; }
  });
}
