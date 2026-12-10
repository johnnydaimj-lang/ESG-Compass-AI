import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { getAllZones } from "../../lib/zones-store";
import { resolveKnowledgeEvidence } from "../../lib/knowledge-policy";
import { resolveKnowledgeSystems } from "../../lib/knowledge-systems";
import { resolveKnowledgeLearning } from "../../lib/knowledge-learning";
import { resolveKnowledgeActivities } from "../../lib/knowledge-activities";
import { CLIMATE_RISK_CASES, sortClimateRiskCases } from "../../lib/climate-risk-cases";
import { buildDailyReport, dailyReadingSections } from "../../lib/pipeline/daily";
import { readPublishedContents, readStories } from "../../lib/publication-store";
import { isFeedEligible } from "../../lib/feed-policy";

const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const asOf = process.argv.find(arg => arg.startsWith("--as-of="))?.split("=")[1]
  || new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || new Date(asOf).toISOString().slice(0, 10) !== asOf)
  throw new Error("Expected a valid --as-of=YYYY-MM-DD");
const at = new Date(Math.min(Date.now(), Date.parse(`${asOf}T23:59:59.999+08:00`)));
const evidence = read("data/knowledge-policy-evidence.json");
const systems = read("data/knowledge-systems.json");
const learning = read("data/knowledge-learning.json");
const activities = resolveKnowledgeActivities(read("data/knowledge-activities.json"),
  read("data/knowledge-monitor/activity-document-checks.json"), asOf);
const zones = getAllZones().map(zone => {
  const { policies, trends } = resolveKnowledgeEvidence(evidence, zone.id, asOf);
  const fresh = policies.filter(policy => policy.fresh);
  return { id: zone.id, name: zone.name, references: policies.length, freshReferences: fresh.length,
    globalReferences: fresh.filter(policy => policy.region === "全球").length,
    regionEntries: [...new Set(fresh.filter(policy => policy.region !== "全球")
      .map(policy => /^中国/.test(policy.region) ? "中国" : policy.region))].sort(),
    readingGroups: resolveKnowledgeSystems(systems, zone.id, policies, asOf).length,
    trends: trends.length, learningEntries: resolveKnowledgeLearning(learning, zone.id, policies, asOf).length,
    reviewDates: [...new Set(fresh.map(policy => policy.reviewedOn))].sort(),
    staleEvidenceIds: policies.filter(policy => !policy.fresh).map(policy => policy.id),
    ...(zone.id === "esg-events" ? { activities: activities.length,
      downloadableReports: activities.filter(item => item.kind === "report").length,
      transparentAwards: activities.filter(item => item.kind === "award").length } : {}),
  };
});
const stored = read("data/publication/daily.json");
const contents = readPublishedContents(), stories = readStories();
const revised = buildDailyReport(contents, stories, at);
const sectionItems = stored.sections.flatMap((section: { items: { id: string }[] }) => section.items);
const status = read("data/publication/status.json");
const queue = read("data/knowledge-monitor/review-queue.json");
const report = {
  asOf, generatedAt: new Date().toISOString(), head: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  scope: "Local working-tree implementation and registered evidence audit; not a new global legal scan or independent professional verification. Live release checked separately. Counts include shared references and do not imply full jurisdiction coverage.",
  productionProbe: existsSync(".local-tools/product-audit/production-before.json")
    ? read(".local-tools/product-audit/production-before.json") : null,
  zones, knowledgeQueue: { asOf: queue.asOf, pending: queue.candidates.filter((item: { status: string }) => item.status === "pending_primary_review").length,
    historicalEntries: queue.candidates.length },
  publication: { raw: contents.length, eligible: contents.filter(isFeedEligible).length, finishedAt: status.finishedAt,
    failedSources: status.sourceRuns.filter((run: { state: string }) => run.state === "failed").map((run: { id: string; error: string }) => ({ id: run.id, error: run.error })),
    skippedSources: status.sourceRuns.filter((run: { state: string }) => run.state === "skipped").length },
  climate: { registeredCases: CLIMATE_RISK_CASES.length,
    rollingFiveYearCases: sortClimateRiskCases(CLIMATE_RISK_CASES, null, "latest", at).length,
    heatCollection: read("data/climate/collection-status.json"),
    manualImplementationReview: "See docs/PRODUCT_EXECUTION_AUDIT_2026-12-10.md; collection counts do not establish engine integration or disclosure export readiness." },
  daily: { storedDate: stored.date, storedHighlights: stored.highlights.length, storedSectionItems: sectionItems.length,
    repeatedHighlights: stored.highlights.filter((item: { id: string }) => sectionItems.some((other: { id: string }) => other.id === item.id)).length,
    storedStories: stored.stories.length, revisedDate: revised.date,
    revisedHighlights: revised.highlights.length,
    revisedBriefs: dailyReadingSections(revised).reduce((n, section) => n + section.items.length, 0),
    revisedStories: revised.stories.length, extraModelCalls: 0 },
};
const destination = `data/research/product-execution-audit-${asOf}.json`;
writeFileSync(destination, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
