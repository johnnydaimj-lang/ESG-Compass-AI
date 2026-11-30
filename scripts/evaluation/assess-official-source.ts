import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { collectWebpageSource, type SourceConfig } from "../../lib/pipeline/collect";
import { isWithinSourceScope } from "../../lib/pipeline/source-scope";
import { prefilterMaterial } from "../../lib/pipeline/prefilter";
import { scoreMaterialWithLlm, getLlmConfig } from "../../lib/pipeline/llm";
import { decideSelection } from "../../lib/pipeline/score";
import { MIN_FEED_SCORE } from "../../lib/feed-policy";
import { promptVersion } from "../../lib/pipeline/prompt";

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--score") || args.length > 1) throw new Error("Only optional --score is supported; source and budget are fixed");
  const scorePromptVersion = promptVersion(["selection-score"]);
  const source = (JSON.parse(readFileSync("data/official-source-pilots.json", "utf8")).sources as SourceConfig[]).find((item) => item.id === "xrb-nz-climate" && item.enabled === false);
  if (!source) throw new Error("Registered disabled pilot source is missing");
  const items = (await collectWebpageSource(source)).filter((item) => isWithinSourceScope(item, source.scope)).slice(0, 2);
  const results = [];
  for (const material of items) {
    const prefilter = prefilterMaterial(material);
    const runs = args.includes("--score") && prefilter.label !== "BLOCK" ? await scoreMaterialWithLlm(material) : null;
    const valid = !!runs && runs.every((run) => run.method === "llm");
    const decision = valid ? decideSelection(runs!, material.sourceTier || "T2") : null;
    results.push({ id: material.id, title: material.title, url: material.articleUrl, sourceId: material.sourceId,
      publishedAt: material.publishedAt, materialSha256: createHash("sha256").update(JSON.stringify({ title: material.title, body: material.body, summary: material.summary, date: material.publishedAt, url: material.articleUrl })).digest("hex"),
      bodyCharacters: material.body?.length || 0, prefilter, runs, scoreStatus: valid ? "scored_needs_review" : "not_scored_or_unavailable",
      scoreFloorMet: !!decision && decision.displayScore >= MIN_FEED_SCORE, curationScoreMet: decision?.selected || false,
      eligibleForPublication: false, reason: "Independent original-only scoring; Chinese summary, editorial evidence review, deduplication and all public gates still required." });
  }
  const report = { checkedAt: new Date().toISOString(), sourceId: source.id, mode: args.includes("--score") ? "original_score_review_only" : "collection_review_only",
    model: args.includes("--score") ? getLlmConfig()?.model || "unconfigured" : null, promptVersion: scorePromptVersion, maxArticles: 2,
    results, sourceEnableWrites: 0, publicationWrites: 0, relationWrites: 0, scoreCalibrationWrites: 0 };
  mkdirSync("data/evaluation/original-assessments", { recursive: true });
  const path = `data/evaluation/original-assessments/${report.checkedAt.replace(/[:.]/g, "-")}.json`;
  writeFileSync(path, JSON.stringify(report, null, 2) + "\n"); console.log(JSON.stringify({ ...report, report: path }, null, 2));
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Assessment failed"); process.exitCode = 1; });
