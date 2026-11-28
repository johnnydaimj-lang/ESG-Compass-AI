import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ContentItem } from "../../lib/contracts/content";
import { blindInput, hashValue, validateDataset, type EvaluationCase, type EvaluationDataset, type Review } from "../../lib/evaluation/quality";

interface SourceDocument {
  id: string; title: string; titleZh: string; url: string; publishedAt: string;
  summaryZh: string; locator: string; sourceName: string; region?: string;
}
interface Manifest {
  version: number; checkedOn: string; scope: string;
  matters: { id: string; aliases: string[]; documents: SourceDocument[] }[];
  controls: (SourceDocument & { group: string; category: string })[];
}
const pointer = JSON.parse(readFileSync("data/evaluation/latest.json", "utf8")) as { dataset: string };
const base = JSON.parse(readFileSync(pointer.dataset, "utf8")) as EvaluationDataset;
validateDataset(base);
const manifestPath = "data/evaluation/supplemental-sources-2026-11-28.json";
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;
if (manifest.version !== 1 || manifest.matters.length !== 4 || manifest.controls.length !== 8) throw new Error("Unexpected supplemental manifest");
const overlapAudit = manifest.matters.map((matter) => {
  const pattern = new RegExp(matter.aliases.join("|"), "i");
  const hits = base.cases.filter((entry) => entry.materials.some(({ content: c }) => pattern.test(`${c.title} ${c.titleZh || ""} ${c.summary} ${c.summaryZh || ""}`)));
  return { matterId: matter.id, developmentHits: hits.filter((c) => c.split === "development").map((c) => c.id), holdoutHits: hits.filter((c) => c.split === "holdout").map((c) => c.id) };
});
if (overlapAudit.some((a) => a.developmentHits.length)) throw new Error(`Potential development/holdout matter overlap: ${JSON.stringify(overlapAudit)}`);
const pending = (): Review => ({ status: "pending", reviewer: null, reviewedAt: null, evidence: [], matterIds: [], reason: "", expected: null });
function freeze(document: SourceDocument, group: string) {
  const content: ContentItem = {
    id: `external-evaluation-${document.id}`, title: document.title, titleZh: document.titleZh,
    summary: document.summaryZh, summaryZh: document.summaryZh, publishedAt: document.publishedAt,
    sourceName: document.sourceName, sourceUrl: document.url, articleUrl: document.url,
    contentType: "观点", region: document.region || "全球", esgTopic: "", importanceLevel: "中",
  };
  return { content, hash: hashValue(content), samplingGroup: `external:${group}` };
}
const additions: EvaluationCase[] = manifest.matters.map((matter) => {
  if (matter.documents.length !== 2) throw new Error("A stage candidate requires two real source documents");
  return { id: `external-stage-${matter.id}`, kind: "relation", split: "holdout", stratum: "stage-change",
    samplingNote: `Historical source-derived candidate, not gold or a current legal status. Document locators: ${matter.documents.map((d) => d.locator).join(" / ")}`,
    materials: matter.documents.map((d) => freeze(d, matter.id)), review: pending() };
});
for (const document of manifest.controls) additions.push({
  id: `external-control-${document.id}`, kind: "selection",
  // IFRS service/monthly pages can mention the new ISSB matter, so keep them in the same split.
  split: document.group === "gri-service-pages" || document.id === "weekly-276" ? "development" : "holdout",
  stratum: "upstream-control", samplingNote: `Source-discovery control candidate (${document.category}), not observed pipeline rejection or human gold. ${document.locator}`,
  materials: [freeze(document, document.group)], review: pending(),
});
const datasetId = `${base.datasetId}-supp-${hashValue(manifest).slice(0, 8)}`;
const directory = resolve("data/evaluation", datasetId);
const file = resolve(directory, "dataset.json");
let dataset: EvaluationDataset;
if (existsSync(file)) {
  dataset = JSON.parse(readFileSync(file, "utf8")) as EvaluationDataset;
  validateDataset(dataset);
  if (dataset.datasetId !== datasetId || dataset.publicationHash !== base.publicationHash) throw new Error("Existing supplement identity mismatch");
} else {
  dataset = { ...base, datasetId, generatedAt: new Date().toISOString(), cases: [...structuredClone(base.cases), ...additions] };
  validateDataset(dataset);
  mkdirSync(directory, { recursive: true });
  writeFileSync(file, JSON.stringify(dataset, null, 2) + "\n");
}
const auditFile = resolve(directory, "supplement-audit.json");
if (!existsSync(auditFile)) writeFileSync(auditFile, JSON.stringify({ parentDatasetId: base.datasetId, parentHash: hashValue(base), manifestPath,
  manifestHash: hashValue(manifest), overlapAudit, addedCaseIds: additions.map((e) => e.id),
  caveats: ["Alias checks detect known overlap, not all semantic overlap. Professional matter identity review remains required.", "External sources have no historical pipeline/model scores. All labels remain pending.", "These are targeted challenge candidates, not an unbiased global coverage sample."] }, null, 2) + "\n");
for (const split of ["development", "holdout"] as const) writeFileSync(resolve(directory, `${split}-inputs.json`), JSON.stringify({ version: 1, datasetId,
  inputs: dataset.cases.filter((e) => e.split === split).map(blindInput) }, null, 2) + "\n");
writeFileSync(resolve(directory, "source-supplement.md"), ["# 历史阶段与上游候选反例补充", "",
  "来源已逐页阅读；事实概述与关系仍为待复核草案，不是标准答案，不发布、不刷新今日时间线。原始数据集及其标注保留，补充集为独立版本。", "",
  ...additions.flatMap((entry) => [`## ${entry.id}`, "", `分组：${entry.split}；采样类型：${entry.stratum}；复核：pending。`, "",
    ...entry.materials.flatMap(({ content: c }) => [`${c.titleZh}`, "", c.summaryZh!, "", `文档日期：${c.publishedAt || "未知，未填采集日期"}；来源：[阅读原文](${c.articleUrl})`, ""]),
    entry.samplingNote, ""]),
  "注意：contentType等字段仅为内部契约占位，不是已核验的分类。原文核对不等于独立专业复核。监管资料仅描述各历史节点，不代替当前规则核查。", "",
].join("\n"));
writeFileSync("data/evaluation/supplement-latest.json", JSON.stringify({ dataset: `data/evaluation/${datasetId}/dataset.json` }, null, 2) + "\n");
console.log(JSON.stringify({ datasetId, selection: dataset.cases.filter((e) => e.kind === "selection").length, relation: dataset.cases.filter((e) => e.kind === "relation").length,
  added: additions.length, addedHoldoutStages: additions.filter((e) => e.kind === "relation").length, reviewed: dataset.cases.filter((e) => e.review.status === "reviewed").length, overlapAudit,
  path: `data/evaluation/${datasetId}/dataset.json` }));
