import { getHomeSummary, getHomeTitle, type ContentItem } from "./contracts/content";
import { isTitleEcho, isUsableGeneratedSummary } from "./pipeline/summary-quality";
import { stableHash } from "./pipeline/text";

export const HOME_LEAD_MAX = 200;
export const DETAIL_SUMMARY_MAX = 600;
const QUALIFICATION = /草案|拟议|征求意见|尚待|尚未|涉嫌|指控|被指|调查中|未决|未生效|自愿|附条件|不确定|谨慎|争议/u;

// A freshness/cache hint, not an evidence or authenticity check. Any material
// or translation change invalidates the optional generated reading copy.
export function readingCopyBasis(item: ContentItem): string {
  return stableHash(JSON.stringify([item.title, item.titleZh, item.summary, item.summaryZh,
    item.sourceUrl, item.articleUrl, item.publishedAt, item.body, item.bodyZh]));
}

function usable(title: string, value: unknown, max: number): value is string {
  return typeof value === "string" && isUsableGeneratedSummary(title, value, { minLength: 20, maxLength: max });
}

// Legacy fallback: select complete source sentences, never synthesize facts.
// Keep an explicit qualification when it would otherwise fall outside the lead.
export function extractHomeLead(summary: string, max = HOME_LEAD_MAX, title = ""): string {
  const text = String(summary || "").trim();
  const sentences = (text.match(/[^。！？]+[。！？]?[”」』]?/gu) || []).filter((sentence) => !title || !isTitleEcho(title, sentence));
  let lead = "";
  for (const sentence of sentences) {
    if (lead && (lead.length >= 40 || lead.length + sentence.length > 120)) break;
    if (lead.length + sentence.length > max) break;
    lead += sentence;
  }
  const qualifier = sentences.find((sentence) => QUALIFICATION.test(sentence) && !lead.includes(sentence));
  if (qualifier) {
    if (lead.length + qualifier.length <= max) return (lead + qualifier).trim();
    if (qualifier.length <= max) return qualifier.trim();
    return ""; // A misleading short version is worse than no extra card text.
  }
  if (lead) return lead.trim();
  // Unusually long single sentences remain visibly excerpts, within the cap.
  let clipped = "";
  for (const point of sentences.join("")) {
    if (clipped.length + point.length > max - 1) break;
    clipped += point;
  }
  clipped = clipped.trimEnd();
  return clipped ? clipped + "…" : "";
}

export function getCurrentReadingLead(item: ContentItem): string | undefined {
  if (item.readingCopyBasis && item.readingCopyBasis === readingCopyBasis(item) && usable(getHomeTitle(item), item.leadZh, HOME_LEAD_MAX)) return item.leadZh.trim();
}

export function getHomeLead(item: ContentItem): string {
  return getCurrentReadingLead(item) || extractHomeLead(getHomeSummary(item), HOME_LEAD_MAX, getHomeTitle(item));
}

export function getCurrentReadingDetail(item: ContentItem): string | undefined {
  if (item.readingCopyBasis && item.readingCopyBasis === readingCopyBasis(item) && usable(getHomeTitle(item), item.detailSummaryZh, DETAIL_SUMMARY_MAX)) return item.detailSummaryZh.trim();
}

export function getEventSummary(item: ContentItem): string {
  // A captured/translated body is source material, not an editorial summary.
  return getCurrentReadingDetail(item) || getHomeSummary(item);
}

export interface GeneratedReadingCopy { summaryZh: string; leadZh: string; detailSummaryZh: string }

export function parseGeneratedReadingCopy(title: string, raw: { leadZh?: unknown; detailSummaryZh?: unknown; summaryZh?: unknown }): GeneratedReadingCopy | null {
  const candidate = raw.detailSummaryZh === undefined ? raw.summaryZh : raw.detailSummaryZh;
  if (typeof candidate !== "string") return null;
  const detail = candidate.trim();
  if (!isUsableGeneratedSummary(title, detail, { minLength: 40, maxLength: DETAIL_SUMMARY_MAX })) return null;
  let lead = usable(title, raw.leadZh, HOME_LEAD_MAX) ? raw.leadZh.trim() : extractHomeLead(detail, HOME_LEAD_MAX, title);
  if (QUALIFICATION.test(detail) && !QUALIFICATION.test(lead)) lead = extractHomeLead(detail, HOME_LEAD_MAX, title);
  if (!usable(title, lead, HOME_LEAD_MAX)) return null;
  // Keep the existing <=300 public-summary contract for gates, search and daily.
  let summary = detail.length <= 300 ? detail : extractHomeLead(detail, 300, title);
  if (!isUsableGeneratedSummary(title, summary)) summary = lead;
  if (!isUsableGeneratedSummary(title, summary)) return null;
  return { summaryZh: summary, leadZh: lead, detailSummaryZh: detail };
}
