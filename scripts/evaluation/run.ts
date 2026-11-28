import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import type { ContentItem } from "../../lib/contracts/content";
import { auditSnapshot, evaluate, hashValue, snapshotPredictions, type EvaluationDataset, type PredictionBundle } from "../../lib/evaluation/quality";
import { promptVersion } from "../../lib/pipeline/prompt";

const args = Object.fromEntries(process.argv.slice(2).map((arg) => { const at = arg.indexOf("="); return [arg.slice(0, at), arg.slice(at + 1)]; }));
if (Object.keys(args).some((key) => !["--dataset", "--predictions", "--split"].includes(key))) throw new Error("Supported: --dataset=<file> --predictions=<file> --split=development|holdout");
if (args["--split"] && !["development", "holdout"].includes(args["--split"])) throw new Error("Invalid split");
const pointer = args["--dataset"] ? null : JSON.parse(readFileSync("data/evaluation/latest.json", "utf8")) as { dataset: string };
const datasetFile = resolve(args["--dataset"] || pointer!.dataset);
const dataset = JSON.parse(readFileSync(datasetFile, "utf8")) as EvaluationDataset;
const predictions = args["--predictions"]
  ? JSON.parse(readFileSync(resolve(args["--predictions"]), "utf8")) as PredictionBundle : snapshotPredictions(dataset);
const requestedSplits = args["--split"] ? [args["--split"] as "development" | "holdout"]
  : args["--predictions"] ? ["development" as const] : ["development" as const, "holdout" as const];
const reports = requestedSplits.map((split) => evaluate(dataset, predictions, split));
// Evaluate frozen inputs only. Current live snapshot is deliberately not used as hidden ground truth.
const selectionContents = dataset.cases.filter((e) => e.kind === "selection").map((e) => e.materials[0].content);
const snapshot = JSON.parse(readFileSync("data/publication/contents.json", "utf8")) as ContentItem[];
const samplingTargets = { selection: { regulation: 10, "operating-impact": 10, "rights-enforcement": 10, "action-adaptation": 10, "research-interpretation": 10, "noise-or-other": 10 },
  relation: { "near-duplicate": 4, "cross-language": 4, "stage-change": 4, "old-report": 4, "similar-topic": 4 } };
const samplingCoverage = (["development", "holdout"] as const).flatMap((split) =>
  Object.entries(samplingTargets).flatMap(([kind, strata]) => Object.entries(strata).map(([stratum, target]) => {
    const entries = dataset.cases.filter((e) => e.split === split && e.kind === kind && e.stratum === stratum);
    return { split, kind, stratum, target, sampled: entries.length, reviewed: entries.filter((e) => e.review.status === "reviewed").length };
  })));
const output = {
  generatedAt: new Date().toISOString(), datasetId: dataset.datasetId, datasetFile,
  datasetHash: hashValue(dataset), publicationHash: dataset.publicationHash,
  runHash: hashValue(predictions), gitHead: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", windowsHide: true }).trim(),
  currentPromptHash: promptVersion("selection-score"),
  ruleHashes: Object.fromEntries(["lib/feed-policy.ts", "lib/roundup-policy.ts", "lib/conference-policy.ts", "lib/pipeline/summary-quality.ts", "lib/evaluation/quality.ts"]
    .map((file) => [file, hashValue(readFileSync(file, "utf8"))])),
  provenance: args["--predictions"] ? "Supplied predictions on frozen inputs; model calls and supplied cost/provenance not independently verified by this replay tool."
    : "Frozen snapshot replay, not a fresh LLM benchmark. Historical model and individual scores may be unavailable. Current prompt hash is context, not claimed historical scoring provenance.",
  modelCalls: 0, modelCost: null, modelCostNote: "No LLM request made by this tool; supplied prediction costs, if any, are not measured here.",
  snapshotAudit: auditSnapshot(snapshot), sampledAudit: auditSnapshot(selectionContents), samplingCoverage,
  samplingGaps: samplingCoverage.filter((c) => c.sampled < c.target), reports,
};
// All generated outputs stay in the evaluation tree; no CLI option can write publication files.
const directory = resolve("data/evaluation", dataset.datasetId.replace(/[^a-zA-Z0-9_-]/g, "_"));
mkdirSync(directory, { recursive: true });
const name = args["--predictions"] ? `comparison-${hashValue(predictions).slice(0, 12)}-${requestedSplits.join("-")}`
  : args["--split"] ? `baseline-${args["--split"]}` : "baseline";
writeFileSync(resolve(directory, `${name}.json`), JSON.stringify(output, null, 2) + "\n");
const markdown = ["# ESG 质量评测基线", "", `数据集：${dataset.datasetId}；方法：${predictions.method}`, "",
  "这是冻结快照重放与规则审计，不是新一轮模型评分。未复核材料不计入专业指标，缺少预测按不可用处理，不从召回分母中删除。", "",
  `现行完整快照：${output.snapshotAudit.records}条，公开${output.snapshotAudit.visible}条，公开精选${output.snapshotAudit.curatedVisible}条。`,
  `越界分数：${output.snapshotAudit.invalidScoreIds.length}；精选分数/来源违规：${output.snapshotAudit.invalidCuratedIds.length}；历史精选标记但被公开质量门槛拦截：${output.snapshotAudit.storedCuratedNotVisibleIds.length}。后者不等于公开泄漏。此审计不证明历史双次评分或编辑判断正确。`, "",
  `采样桶不足：${output.samplingGaps.map((g) => `${g.split}/${g.stratum} ${g.sampled}/${g.target}`).join("；") || "无"}。桶名均为采样启发，不是已复核的实际类别覆盖。`, "",
  ...reports.flatMap((r) => [`## ${r.split}`, "", `样本${r.counts.total}；专业复核${r.counts.reviewed}；待复核${r.counts.pending}；争议${r.counts.disputed}。`,
    `精选精确率：${r.curated.precision === null ? "不可评估" : r.curated.precision.toFixed(3)}；召回：${r.curated.recall === null ? "不可评估" : r.curated.recall.toFixed(3)}。`,
    `关系准确率：${r.relation.accuracy === null ? "不可评估" : r.relation.accuracy.toFixed(3)}；未决语义关联：${r.relation.unresolved}。`,
    `关系类型精确率：${r.relation.typedPrecision === null ? "不可评估" : r.relation.typedPrecision.toFixed(3)}；关系类型召回：${r.relation.typedRecall === null ? "不可评估" : r.relation.typedRecall.toFixed(3)}。未决聚类不充当已确认进展。`,
    `状态：${r.status}；发布门槛：${r.gate}。`, ""]),
  "门槛是否达成需专业复核、样本覆盖与关键反例共同验收；工具不自动宣布上线通过。错误清单与分层分母见同名JSON。", "",
].join("\n");
writeFileSync(resolve(directory, `${name}.md`), markdown);
console.log(JSON.stringify({ datasetId: dataset.datasetId, snapshotAudit: output.snapshotAudit,
  reports: reports.map((r) => ({ split: r.split, counts: r.counts, status: r.status, curated: r.curated, relation: r.relation })), output: `data/evaluation/${dataset.datasetId}/${name}.json` }));
