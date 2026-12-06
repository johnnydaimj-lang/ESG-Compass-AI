import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { collectKnowledgeReviewCandidates, type KnowledgeReviewCandidate } from "../../lib/knowledge-monitor";
import type { ContentItem } from "../../lib/contracts/content";
import type { KnowledgePolicy } from "../../lib/knowledge-policy";

const asOf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
const path = "data/knowledge-monitor/review-queue.json";
const prior: KnowledgeReviewCandidate[] = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")).candidates || [] : [];
const items: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
const references: KnowledgePolicy[] = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8")).policies;
const candidates = collectKnowledgeReviewCandidates(items, references, prior, asOf);
const dryRun = process.argv.includes("--dry-run");
if (!dryRun) {
  mkdirSync("data/knowledge-monitor", { recursive: true });
  writeFileSync(path, JSON.stringify({ version: 1, asOf, purpose: "待核对线索；candidateZoneIds 和 reviewTargets 仅为研究入口，不证明法律关联或适用。", candidates }, null, 2) + "\n");
}
console.log(JSON.stringify({ asOf, added: candidates.length - prior.length, pending: candidates.filter((item) => item.status === "pending_primary_review").length, dryRun, path }));
