import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, relative } from "node:path";
import type { ContentItem } from "../../lib/contracts/content";
import { blindInput, hashValue, validateDataset, type EvaluationCase, type EvaluationDataset, type FrozenMaterial, type Review, type Split } from "../../lib/evaluation/quality";
import { cosineSimilarity } from "../../lib/pipeline/text";
import { sourceKey } from "../../lib/policy-context";

const root = process.cwd();
const contents = JSON.parse(readFileSync(resolve(root, "data/publication/contents.json"), "utf8")) as ContentItem[];
if (contents.length < 120 || new Set(contents.map((c) => c.id)).size !== contents.length) throw new Error("Need at least 120 unique real records");
const publicationHash = hashValue(contents);
const datasetId = `m0-${publicationHash.slice(0, 12)}`;
const directory = resolve(root, "data/evaluation", datasetId);
function writeBlindInputs(dataset: EvaluationDataset) {
  for (const split of ["development", "holdout"] as const) {
    writeFileSync(resolve(directory, `${split}-inputs.json`), JSON.stringify({ version: 1, datasetId: dataset.datasetId,
      inputs: dataset.cases.filter((e) => e.split === split).map(blindInput) }, null, 2) + "\n");
  }
}
function writePointer() {
  writeFileSync(resolve(root, "data/evaluation/latest.json"), JSON.stringify({ dataset: `data/evaluation/${datasetId}/dataset.json` }, null, 2) + "\n");
}
if (existsSync(resolve(directory, "dataset.json"))) {
  const existing = JSON.parse(readFileSync(resolve(directory, "dataset.json"), "utf8")) as EvaluationDataset;
  validateDataset(existing);
  if (existing.datasetId !== datasetId || existing.publicationHash !== publicationHash) throw new Error("Existing dataset identity mismatch");
  writeBlindInputs(existing);
  writePointer();
  console.log(`Dataset already exists; annotations preserved: ${relative(root, directory)}`);
  process.exit(0);
}

// Existing story/URL groups are provisional sampling aids, never gold identity labels.
const parents = new Map<string, string>();
const find = (key: string): string => {
  const parent = parents.get(key);
  if (!parent) { parents.set(key, key); return key; }
  if (parent === key) return key;
  const result = find(parent); parents.set(key, result); return result;
};
for (const c of contents) {
  const story = `story:${c.pipeline?.storyId || c.id}`;
  const url = sourceKey(c.articleUrl || c.sourceUrl);
  if (url) parents.set(find(`url:${url}`), find(story));
  else find(story);
}
const materials: FrozenMaterial[] = contents.map((content) => ({
  content, hash: hashValue(content), samplingGroup: find(`story:${content.pipeline?.storyId || content.id}`),
}));
const splitOf = (m: FrozenMaterial): Split => Number.parseInt(hashValue(m.samplingGroup).slice(0, 8), 16) % 2 === 0 ? "development" : "holdout";
const strata = ["regulation", "operating-impact", "rights-enforcement", "action-adaptation", "research-interpretation", "noise-or-other"];
function stratum(m: FrozenMaterial): string {
  const c = m.content, value = `${c.title} ${c.titleZh || ""} ${c.summaryZh || c.summary}`.toLowerCase();
  if (/人权|劳工|强迫劳动|处罚|调查|human rights|forced labo|penalt|enforcement/.test(value)) return "rights-enforcement";
  if (/停产|停工|损失|受灾|洪水|风暴|高温|flood|hurricane|heatwave|disrupt|damage/.test(value)) return "operating-impact";
  if (/减排|循环|适应|韧性|收购|签署|减碳|adaptation|resilien|recycl|decarbon/.test(value)) return "action-adaptation";
  if (c.contentType === "政策") return "regulation";
  if (c.contentType === "学术" || c.contentType === "观点") return "research-interpretation";
  return "noise-or-other";
}
const review = (): Review => ({ status: "pending", reviewer: null, reviewedAt: null, evidence: [], matterIds: [], reason: "", expected: null });
const cases: EvaluationCase[] = [];
for (const split of ["development", "holdout"] as const) {
  const used = new Set<string>();
  const candidates = materials.filter((m) => splitOf(m) === split).sort((a, b) => hashValue(a.content.id).localeCompare(hashValue(b.content.id)));
  let selected = 0;
  const add = (m: FrozenMaterial) => {
    if (used.has(m.samplingGroup) || selected >= 60) return false;
    used.add(m.samplingGroup); selected++;
    cases.push({ id: `selection-${hashValue(m.content.id).slice(0, 16)}`, kind: "selection", split, stratum: stratum(m),
      samplingNote: "Heuristic sampling bucket only; publication/score status is not a human label. Verify source, scope, dates and matter identity.", materials: [m], review: review() });
    return true;
  };
  for (const category of strata) {
    const pool = candidates.filter((m) => stratum(m) === category);
    // Include current curated, low-score and uncertain cases instead of only easy positives.
    const bands = [pool.filter((m) => m.content.recommended), pool.filter((m) => (m.content.pipeline?.score ?? 0) < 30), pool];
    let count = 0;
    for (let i = 0; i < pool.length * 3 && count < 10; i++) {
      const band = bands[i % 3];
      const candidate = band[Math.floor(i / 3)];
      if (candidate && add(candidate)) count++;
    }
  }
  for (const m of candidates) add(m);
  if (selected !== 60) throw new Error(`Insufficient independent sampling groups in ${split}`);
}

const selectedIds = new Set(cases.flatMap((entry) => entry.materials.map((m) => m.content.id)));
const selectedGroups = new Set(cases.flatMap((entry) => entry.materials.map((m) => m.samplingGroup)));
const related = materials.filter((m) => selectedGroups.has(m.samplingGroup) && !selectedIds.has(m.content.id));
const pool = [...cases.map((entry) => entry.materials[0]), ...related.slice(0, 120)];
const pairCategories = ["near-duplicate", "cross-language", "stage-change", "old-report", "similar-topic"];
const stage = /提议|通过|生效|咨询|草案|裁决|调查|propos|adopt|effective|consult|draft|ruling|investigat/i;
const chinese = (c: ContentItem) => /[\u3400-\u9fff]/u.test(c.title);
const textOf = (c: ContentItem) => `${c.title} ${c.summary}`;
const candidates: { left: FrozenMaterial; right: FrozenMaterial; category: string; similarity: number; split: Split }[] = [];
for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
  const left = pool[i], right = pool[j];
  const split = splitOf(left);
  if (splitOf(right) !== split || left.content.id === right.content.id) continue;
  const similarity = cosineSimilarity(textOf(left.content), textOf(right.content));
  const days = Math.abs(Date.parse(left.content.publishedAt) - Date.parse(right.content.publishedAt)) / 86_400_000;
  const category = chinese(left.content) !== chinese(right.content) ? "cross-language"
    : similarity >= 0.85 ? "near-duplicate"
    : days > 30 ? "old-report"
    : stage.test(textOf(left.content)) && stage.test(textOf(right.content)) ? "stage-change" : "similar-topic";
  candidates.push({ left, right, category, similarity, split });
}
candidates.sort((a, b) => b.similarity - a.similarity || a.left.content.id.localeCompare(b.left.content.id) || a.right.content.id.localeCompare(b.right.content.id));
for (const split of ["development", "holdout"] as const) {
  const used = new Set<string>();
  let selected = 0;
  const add = (pair: typeof candidates[number]) => {
    const id = `relation-${hashValue([pair.left.content.id, pair.right.content.id]).slice(0, 16)}`;
    if (used.has(id) || selected >= 20) return false;
    used.add(id); selected++;
    cases.push({ id, kind: "relation", split, stratum: pair.category,
      samplingNote: `Candidate for review, not a relation label. Lexical similarity=${pair.similarity.toFixed(3)}; verify actual identity, stages, language and dates.`,
      materials: [pair.left, pair.right], review: review() });
    return true;
  };
  for (const category of pairCategories) {
    let count = 0;
    for (const pair of candidates.filter((p) => p.split === split && p.category === category)) {
      if (count >= 4) break;
      if (add(pair)) count++;
    }
  }
  for (const pair of candidates.filter((p) => p.split === split)) add(pair);
  if (selected !== 20) throw new Error(`Insufficient relation pairs in ${split}`);
}
const dataset: EvaluationDataset = { version: 1, datasetId, publicationHash, generatedAt: new Date().toISOString(), cases };
validateDataset(dataset);
mkdirSync(directory, { recursive: true });
writeFileSync(resolve(directory, "dataset.json"), JSON.stringify(dataset, null, 2) + "\n");
writeBlindInputs(dataset);
const pack = ["# ESG 真实材料复核包", "", `数据集：${datasetId}。120条材料与40对关系候选，全部待复核。`,
  "", "本包隐藏现有分数与精选标记以减少锚定；标题、摘要和链接来自现有快照，未声称已逐篇核对原文。请逐条打开来源，记录具体依据和事项身份。候选分层不是正确分类。", "",
  ...cases.flatMap((entry) => [
    `## ${entry.id}`, "", `类型：${entry.kind}；分组：${entry.split}；采样桶：${entry.stratum}（待核实）`, "",
    ...entry.materials.flatMap((m, i) => [`材料${i + 1}：${m.content.titleZh || m.content.title}`, "",
      `报道来源：${m.content.sourceName}；报道日期：${m.content.publishedAt}`, "",
      m.content.summaryZh || m.content.summary, "", `阅读地址：${m.content.articleUrl || m.content.sourceUrl}`, ""]),
    "复核状态：pending。请在 dataset.json 对应 review 中填写实际复核人、复核时间、证据位置、事项ID、结论及理由。", "",
  ]),
].join("\n");
writeFileSync(resolve(directory, "review-pack.md"), pack);
writePointer();
console.log(JSON.stringify({ datasetId, selection: cases.filter((e) => e.kind === "selection").length, relation: cases.filter((e) => e.kind === "relation").length,
  reviewed: 0, strata: Object.fromEntries([...new Set(cases.map((e) => e.stratum))].map((s) => [s, cases.filter((e) => e.stratum === s).length])), directory: relative(root, directory) }));
