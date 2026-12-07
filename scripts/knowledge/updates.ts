import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { collectKnowledgeReviewCandidates, type KnowledgeReviewCandidate } from "../../lib/knowledge-monitor";
import type { ContentItem } from "../../lib/contracts/content";
import type { KnowledgePolicy } from "../../lib/knowledge-policy";
import type { SourceConfig } from "../../lib/pipeline/collect";

const asOf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
const path = "data/knowledge-monitor/review-queue.json";
const prior: KnowledgeReviewCandidate[] = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")).candidates || [] : [];
const items: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
const references: KnowledgePolicy[] = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8")).policies;
const { sources } = JSON.parse(readFileSync("data/sources.json", "utf8")) as { sources: SourceConfig[] };
const candidates = collectKnowledgeReviewCandidates(items, references, prior, asOf, sources);
const pending = candidates.filter((item) => item.status === "pending_primary_review");
const dryRun = process.argv.includes("--dry-run");
if (!dryRun) {
  mkdirSync("data/knowledge-monitor", { recursive: true });
  writeFileSync(path, JSON.stringify({ version: 1, asOf, purpose: "官方渠道待核线索优先。来源、议题和材料关联均须复核后方可作为正式依据。", candidates }, null, 2) + "\n");
}
console.log(JSON.stringify({ asOf, added: candidates.length - prior.length, pending: pending.length,
  officialPending: pending.filter((item) => item.discovery === "official_channel").length, dryRun, path }));
