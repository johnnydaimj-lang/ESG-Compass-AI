import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import type { ContentItem } from "../../lib/contracts/content";
import { resolveCompanyEvidence } from "../../lib/company-evidence";
import { COMPANY_CLIMATE_CASE_EXPANSION } from "../../lib/company-climate-case-expansion";
import { CLIMATE_RISK_CASES, sortClimateRiskCases } from "../../lib/climate-risk-cases";
import { isCompanyLearning } from "../../lib/company-learning";
import { sourceKey } from "../../lib/policy-context";

if (process.argv.length > 2) throw new Error("This offline audit accepts no arguments; it never fetches or publishes.");
const raw = JSON.parse(readFileSync("data/research/company-event-evidence.json", "utf8"));
const contents = JSON.parse(readFileSync("data/publication/contents.json", "utf8")) as ContentItem[];
const now = new Date();
const asOf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(now);
const entries = Array.isArray(raw.entries) ? raw.entries : [];
const failures: string[] = [];
if (raw.version !== 1 || !entries.length) failures.push("Invalid or empty evidence snapshot");
const resolved = entries.filter((entry: { contentId?: string }) => {
  const content = contents.find((item) => item.id === entry.contentId);
  const result = content && resolveCompanyEvidence(raw, content, asOf);
  if (!result) failures.push(`Needs source recheck or material refresh: ${entry.contentId || "unknown"}`);
  return !!result;
});
for (const item of COMPANY_CLIMATE_CASE_EXPANSION) {
  if (!sourceKey(item.href) || !item.sourceLocator || !item.verifiedAt || item.verifiedAt > asOf
    || !item.disclosedAt || item.occurredAt > item.disclosedAt || !isCompanyLearning(item.learning)) failures.push(`Incomplete historical case: ${item.id}`);
}
if (new Set(CLIMATE_RISK_CASES.map((item) => item.id)).size !== CLIMATE_RISK_CASES.length) failures.push("Duplicate case IDs");
const report = { checkedAt: now.toISOString(), asOf, mode: "offline_integrity_only", networkRequests: 0,
  eventEvidenceRecords: entries.length, resolvedEventEvidence: resolved.length,
  historicalCasesTotal: CLIMATE_RISK_CASES.length, historicalCasesInFiveYears: sortClimateRiskCases(CLIMATE_RISK_CASES, null, "latest", now).length,
  expandedHistoricalCases: COMPANY_CLIMATE_CASE_EXPANSION.length, failures,
  notes: "Checks bindings and completeness, not factual truth, independent professional review, scoring or publication approval." };
mkdirSync("data/evaluation/company-evidence-audit", { recursive: true });
writeFileSync(`data/evaluation/company-evidence-audit/${report.checkedAt.replace(/[:.]/g, "-")}.json`, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
