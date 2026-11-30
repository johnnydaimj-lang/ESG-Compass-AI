import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { ContentItem } from "../../lib/contracts/content";
import { fetchPrimaryCandidate, primaryCandidates, primaryOptions } from "../../lib/discovery/primary-sources";
import { policyRelationsForEvent } from "../../lib/policy-context";

async function main() {
  const options = primaryOptions(process.argv.slice(2));
  const snapshot = readFileSync("data/publication/contents.json", "utf8");
  const references = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
  const contents = JSON.parse(snapshot) as ContentItem[];
  const relations = JSON.parse(readFileSync("data/publication/event-progress.json", "utf8"));
  const reviewed = contents.filter((item) => item.contentType === "政策" && /ESG Today/i.test(item.sourceName)).flatMap((item) =>
    policyRelationsForEvent(relations, contents, item.id).map((relation) => ({ sourceUrl: relation.policy.document.url, id: relation.matterId, origin: "reviewed-policy-reference" as const, contentId: item.id })));
  const candidates = primaryCandidates(contents, [...reviewed, ...(options.referenceSeeds ? references.policies : [])]);
  const selected = candidates.slice(0, options.max), results = [];
  if (options.fetch) for (const candidate of selected) {
    const result = await fetchPrimaryCandidate(candidate); results.push(result);
    if (result.status === "rate_limited") break;
  }
  const report = { version: 1, checkedAt: new Date().toISOString(), mode: options.fetch ? "bounded_fetch_review_only" : "offline_preview",
    snapshotSha256: createHash("sha256").update(snapshot).digest("hex"), budget: options.max, candidates: candidates.length,
    selected, networkRequests: results.length, results, publicationWrites: 0, scoringCalls: 0,
    limits: "Fetched is not verified. No original-document relation, score, legal milestone or publication is created; non-requested items are not successes." };
  mkdirSync("data/evaluation/primary-sources", { recursive: true });
  const path = `data/evaluation/primary-sources/${report.checkedAt.replace(/[:.]/g, "-")}.json`;
  writeFileSync(path, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ ...report, selected: undefined, results: results.map((result) => ({ url: result.url, status: result.status })), report: path }, null, 2));
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Primary review failed"); process.exitCode = 1; });
