import { createHash } from "node:crypto";
import type { ContentItem } from "./contracts/content";
import { isFeedEligible } from "./feed-policy";
import { sourceKey } from "./policy-context";
import { isCompanyLearning, type CompanyLearning } from "./company-learning";

export interface CompanyEvidence {
  contentId: string;
  materialHash: string;
  primary: {
    publisher: string;
    host: string;
    url: string;
    title: string;
    role: "company_disclosure" | "regulator_notice";
    publishedOn: string;
    locator: string;
    supportingExcerpt: string;
  };
  checkedOn: string;
  reviewMethod: "assistant_source_check";
  facts: string[];
  learning: CompanyLearning;
}

export function companyMaterialHash(item: ContentItem): string {
  return createHash("sha256").update(JSON.stringify({ id: item.id, title: item.title,
    titleZh: item.titleZh, summary: item.summary, summaryZh: item.summaryZh, body: item.body, bodyZh: item.bodyZh,
    article: sourceKey(item.articleUrl || item.sourceUrl), publishedAt: item.publishedAt })).digest("hex");
}

const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
function date(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

// Explicit source checks only. Company names, topics and clusters never create links.
export function resolveCompanyEvidence(raw: unknown, item: ContentItem, asOf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date())): CompanyEvidence | undefined {
  if (!isFeedEligible(item) || !object(raw) || raw.version !== 1 || !Array.isArray(raw.entries)) return;
  const matches = raw.entries.filter((entry) => object(entry) && entry.contentId === item.id);
  if (matches.length !== 1) return;
  const entry = matches[0] as Record<string, unknown>;
  if (entry.materialHash !== companyMaterialHash(item) || entry.reviewMethod !== "assistant_source_check"
    || !date(asOf) || !date(entry.checkedOn) || entry.checkedOn > asOf || !object(entry.primary)
    || !Array.isArray(entry.facts) || entry.facts.length < 1 || entry.facts.length > 3
    || !entry.facts.every((fact) => text(fact) && fact.length <= 220) || !isCompanyLearning(entry.learning)) return;
  const primary = entry.primary;
  if (![primary.publisher, primary.host, primary.url, primary.title, primary.locator, primary.supportingExcerpt].every(text)
    || !["company_disclosure", "regulator_notice"].includes(primary.role as string)
    || !date(primary.publishedOn) || primary.publishedOn > entry.checkedOn || !sourceKey(primary.url as string)) return;
  const url = new URL(primary.url as string);
  if (url.protocol !== "https:" || url.hostname !== primary.host || url.pathname === "/"
    || ["news.google.com", "weixin.sogou.com"].includes(url.hostname)
    || !Number.isFinite(Date.parse(item.publishedAt)) || item.publishedAt.slice(0, 10) > entry.checkedOn) return;
  return entry as unknown as CompanyEvidence;
}
