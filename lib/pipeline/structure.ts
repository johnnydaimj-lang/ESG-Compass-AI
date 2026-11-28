import type { RawMaterial, StructuredFact } from "@/lib/contracts/pipeline";
import { compactText, stableHash } from "./text";
import { sourceKey } from "../policy-context";

export interface ReviewedFactEvidence {
  sourceUrl: string;
  quote: string;
  locator: string;
  reviewer: string;
  subject: string;
  action: string;
  object: string;
  occurredAt: string | null;
}
function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
function supported(material: RawMaterial, evidence?: ReviewedFactEvidence): evidence is ReviewedFactEvidence {
  if (!evidence || ![evidence.sourceUrl, evidence.quote, evidence.locator, evidence.reviewer, evidence.subject, evidence.action, evidence.object]
    .every((value) => typeof value === "string" && !!value.trim())) return false;
  const article = material.articleUrl || "";
  try {
    if (["news.google.com", "weixin.sogou.com"].includes(new URL(article).hostname)) return false;
  } catch { return false; }
  if (!material.body || !material.body.includes(evidence.quote) || !sourceKey(article) || sourceKey(article) !== sourceKey(evidence.sourceUrl)) return false;
  if (![evidence.subject, evidence.action, evidence.object].every((value) => evidence.quote.includes(value))) return false;
  if (evidence.occurredAt !== null) {
    const date = evidence.occurredAt, publication = material.publishedAt.slice(0, 10);
    if (!validDate(date) || !validDate(publication) || date > publication) return false;
    const [, month, day] = date.split("-");
    const chinese = `${date.slice(0, 4)}年${Number(month)}月${Number(day)}日`;
    if (!evidence.quote.includes(date) && !evidence.quote.includes(chinese)) return false;
  }
  return true;
}

export function structureMaterial(material: RawMaterial, evidence?: ReviewedFactEvidence): StructuredFact {
  const title = compactText(material.content.titleZh || material.title);
  const base: StructuredFact = {
    title: title.slice(0, 30), subject: "", action: "", object: "", occurredAt: null,
    sourceAttribution: compactText(material.sourceName), materialId: material.id, extractionStatus: "unverified",
  };
  if (!supported(material, evidence)) return base;
  return { ...base, subject: evidence.subject, action: evidence.action, object: evidence.object, occurredAt: evidence.occurredAt,
    extractionStatus: "source_supported", evidenceLocator: evidence.locator,
    evidenceSourceUrl: evidence.sourceUrl, evidenceQuote: evidence.quote, evidenceReviewer: evidence.reviewer };
}

export function factKey(fact: StructuredFact): string {
  if (fact.extractionStatus !== "source_supported") return stableHash(`unverified:${fact.materialId || JSON.stringify(fact)}`);
  return stableHash(`${fact.subject}|${fact.action}|${fact.object}|${fact.occurredAt || ""}`);
}
