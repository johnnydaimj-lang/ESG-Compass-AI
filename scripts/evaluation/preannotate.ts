import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { preannotate } from "../../lib/evaluation/preannotate";
import { hashValue, validateDataset, type EvaluationDataset } from "../../lib/evaluation/quality";

const datasetArg = process.argv.slice(2).find((arg) => arg.startsWith("--dataset="))?.slice("--dataset=".length);
if (process.argv.slice(2).some((arg) => !arg.startsWith("--dataset="))) throw new Error("Supported: --dataset=<evaluation dataset>");
const pointer = datasetArg ? { dataset: datasetArg } : JSON.parse(readFileSync("data/evaluation/latest.json", "utf8")) as { dataset: string };
const dataset = JSON.parse(readFileSync(pointer.dataset, "utf8")) as EvaluationDataset;
validateDataset(dataset);
const directory = resolve("data/evaluation", dataset.datasetId);
if (directory !== resolve(dirname(pointer.dataset))) throw new Error("Evaluation directory mismatch");
const annotations = dataset.cases.map(preannotate);
writeFileSync(resolve(directory, "preannotations.json"), JSON.stringify({ version: 1, datasetId: dataset.datasetId,
  datasetHash: hashValue(dataset), generatedAt: new Date().toISOString(), modelCalls: 0,
  ruleHashes: Object.fromEntries(["lib/evaluation/preannotate.ts", "lib/roundup-policy.ts", "lib/conference-policy.ts", "lib/pipeline/summary-quality.ts"]
    .map((file) => [file, hashValue(readFileSync(file, "utf8"))])),
  notice: "Rule-assisted drafts only. All remain pending; no gold, score changes or publication writes.", annotations }, null, 2) + "\n");
writeFileSync(resolve(directory, "preannotations.md"), ["# ESG 样本预标注", "",
  "全部为规则辅助草案，独立于正式review保存，不进入专业指标；未使用原评分或精选标记，没有调整评分。仅有快照依据，不能替代原文核验。", "",
  ...annotations.flatMap((a) => [`## ${a.caseId}`, "", `处置候选：${a.suggestedDisposition}；精选建议：未判定；状态：pending_review。`, "",
    ...(a.relationHint ? [a.relationHint, ""] : []), ...a.flags.map((f) => `- ${f}`), ""]),
].join("\n"));
console.log(JSON.stringify({ datasetId: dataset.datasetId, drafts: annotations.length, reviewed: dataset.cases.filter((e) => e.review.status === "reviewed").length,
  dispositions: Object.fromEntries([...new Set(annotations.map((a) => a.suggestedDisposition))].map((d) => [d, annotations.filter((a) => a.suggestedDisposition === d).length])) }));
