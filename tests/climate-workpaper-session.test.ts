import assert from "node:assert/strict";
import test from "node:test";
import { buildClimateWorkpaper, EMPTY_WORKPAPER, workpaperMarkdown, workpaperCsv, type WorkpaperInput, type WorkpaperContext } from "../lib/climate-workpaper";
import { comparisonDraft, compareResearch, snapshotResearch } from "../lib/climate-comparison";
import { importClimateWorkpaper, MAX_WORKPAPER_BYTES } from "../lib/climate-workpaper-import";
import { markPersonalCheck } from "../lib/climate-research";

const context: WorkpaperContext = { family: "ipcc", scenarioId: "ssp245", horizon: "2041–2060", risk: "高温", latitude: 31.23, longitude: 121.47 };
const other = { ...context, scenarioId: "ssp585" };
const now = new Date("2026-12-10T05:00:00Z");
const input: WorkpaperInput = { ...EMPTY_WORKPAPER, entity: "虚拟研究", period: "2026", scope: "一座工厂", business: "生产与冷却", rationale: "用中间路径建立参照", dependency: "依赖冷却", impact: "停工可能减少贡献毛利", response: "考虑备用电源", riskEvidence: "分析理由", impactEvidence: "条件假设", responseEvidence: "初步计划", conditional: { enabled: true, downtimeDays: "3", dailyMargin: "2", repairCost: "4", basis: "个人条件假设A" } };
const second = { ...input, rationale: "用高排放路径探究压力", impact: "假定停工更久", conditional: { ...input.conditional!, downtimeDays: "5", repairCost: "6", basis: "个人条件假设B" } };
const ref = snapshotResearch(input, context);
const json = (value = input) => JSON.stringify(buildClimateWorkpaper(value, context, now));

test("current JSON resumes inputs and context; imported results and review claims are never trusted", () => {
  const value = markPersonalCheck(input, context, "risk", now);
  const paper = buildClimateWorkpaper(value, context, now);
  const serialized = JSON.stringify({ ...paper, status: "approved", calculation: { result: { total: 999 } }, rows: [{ status: "verified" }] });
  const restored = importClimateWorkpaper(serialized);
  assert.deepEqual(restored.context, context);
  assert.deepEqual(restored.input, input);
  assert.equal(restored.input.personalChecks, undefined);
  assert.equal(buildClimateWorkpaper(restored.input, restored.context, now).calculation.result?.total, 10);
  assert.equal(buildClimateWorkpaper(restored.input, restored.context, now).reviewSummary.checked, 0);
  assert.equal(buildClimateWorkpaper(restored.input, restored.context, now).status, "draft_unreviewed");
});
test("v1/v2 and BOM imports migrate explicitly without inventing missing text or zero numbers", () => {
  for (const [schemaVersion, templateVersion] of [[1, "qualitative-1"], [2, "personal-research-2"]] as const) {
    const paper = buildClimateWorkpaper(EMPTY_WORKPAPER, context, now);
    const { familyKey: _unused, ...oldContext } = paper.context;
    const result = importClimateWorkpaper("\uFEFF" + JSON.stringify({ ...paper, schemaVersion, templateVersion, context: oldContext }));
    assert.deepEqual(result.input, EMPTY_WORKPAPER);
    assert.deepEqual(result.context, context);
    assert.equal(buildClimateWorkpaper(result.input, result.context).calculation.result, null);
  }
});
test("malformed, foreign, oversized, unsafe and incompatible imports fail without mutating the source", () => {
  for (const raw of ["not JSON", "[]", "null", "{}", '{"__proto__":{}}', '{"constructor":{}}', " ".repeat(MAX_WORKPAPER_BYTES + 1)]) assert.throws(() => importClimateWorkpaper(raw));
  const paper = JSON.parse(json());
  for (const altered of [
    { ...paper, schemaVersion: 99 }, { ...paper, templateVersion: "arbitrary" },
    { ...paper, input: { ...paper.input, impact: null } },
    { ...paper, input: { ...paper.input, responseStatus: "approved" } },
    { ...paper, input: { ...paper.input, entity: "a".repeat(1001) } },
    { ...paper, input: { ...paper.input, conditional: { ...paper.input.conditional, enabled: "true" } } },
    { ...paper, context: { ...paper.context, latitude: "31" } },
    { ...paper, context: { ...paper.context, latitude: 91 } },
    { ...paper, context: { ...paper.context, risk: "碳成本" } },
    { ...paper, context: { ...paper.context, familyKey: "toString" } },
    { ...paper, context: { ...paper.context, version: "unavailable version" } },
    { ...paper, context: { ...paper.context, source: "https://example.com" } },
    { ...paper, context: { ...paper.context, scenarioId: "not-a-path" } },
    { ...paper, context: { ...paper.context, horizon: "2100" } },
    { ...paper, calculation: { ...paper.calculation, unit: "USD" } },
  ]) assert.throws(() => importClimateWorkpaper(JSON.stringify(altered)));
  assert.equal(paper.input.entity, "虚拟研究");
});
test("invalid and missing numeric text remains editable, never silently clamped or replaced", () => {
  for (const raw of ["", "-1", "NaN", "366"]) {
    const result = importClimateWorkpaper(json({ ...input, conditional: { ...input.conditional!, downtimeDays: raw } }));
    assert.equal(result.input.conditional?.downtimeDays, raw);
    assert.equal(buildClimateWorkpaper(result.input, result.context).calculation.result, null);
  }
});
test("a second path copies only common context, not conclusions, evidence, checks or conditional impacts", () => {
  const checked = markPersonalCheck(input, context, "impact", now), draft = comparisonDraft(checked);
  assert.equal(draft.entity, input.entity); assert.equal(draft.business, input.business);
  assert.equal(draft.conditional?.dailyMargin, "2");
  for (const key of ["rationale", "dependency", "impact", "response", "riskEvidence", "impactEvidence", "responseEvidence"] as const) assert.equal(draft[key], "");
  assert.equal(draft.personalChecks, undefined); assert.equal(draft.evidenceDetails, undefined);
  assert.equal(draft.conditional?.downtimeDays, ""); assert.equal(draft.conditional?.repairCost, "");
  const snapshot = snapshotResearch(checked, context); checked.conditional!.basis = "改动后的理由";
  assert.equal(snapshot.input.conditional?.basis, "个人条件假设A");
  checked.conditional!.basis = "个人条件假设A";
});
test("same-basis comparison uses hand-checked totals and signed differences, never a scenario multiplier", () => {
  const comparison = compareResearch(second, other, ref, now);
  assert.equal(comparison.status, "aligned");
  assert.equal(comparison.referenceCalculation.result?.total, 10);
  assert.equal(comparison.currentCalculation.result?.total, 16);
  assert.equal(comparison.delta, 6);
  assert.equal(compareResearch(input, context, snapshotResearch(second, other), now).delta, -6);
  assert.equal(compareResearch(input, other, ref, now).delta, 0); // Changing a label alone cannot change money.
  assert.equal(compareResearch({ ...second, conditional: { ...second.conditional, dailyMargin: "2.00" } }, other, ref, now).delta, 6);
});
test("scope, coordinates, risk, time, family, edition and monetary basis mismatches block differences", () => {
  for (const key of ["entity", "period", "scope", "business"] as const) {
    assert.equal(compareResearch({ ...second, [key]: "另一范围" }, other, ref, now).delta, null);
    assert.equal(compareResearch({ ...second, [key]: "" }, other, ref, now).delta, null);
  }
  for (const changed of [{ ...other, latitude: 32 }, { ...other, longitude: 120 }, { ...other, risk: "洪水与降雨" }, { ...other, horizon: "2081–2100" }, { ...other, family: "iea" as const, scenarioId: "nze", risk: "碳成本", horizon: "2050" }])
    assert.equal(compareResearch(second, changed, ref, now).delta, null);
  assert.equal(compareResearch(second, context, ref, now).delta, null);
  assert.equal(compareResearch(second, other, { ...ref, scenario: { ...ref.scenario, version: "旧版" } }, now).delta, null);
  assert.equal(compareResearch({ ...second, conditional: { ...second.conditional, dailyMargin: "3" } }, other, ref, now).delta, null);
  assert.equal(compareResearch({ ...second, rationale: "" }, other, ref, now).delta, null);
  assert.equal(compareResearch({ ...second, conditional: { ...second.conditional, repairCost: "" } }, other, ref, now).delta, null);
});
test("IEA and NGFS support qualitative two-path reading without invented financial values", () => {
  for (const family of ["iea", "ngfs"] as const) {
    const a = { ...context, family, scenarioId: family === "iea" ? "steps" : "delayed", horizon: "2050", risk: "能源与技术转型" };
    const b = { ...a, scenarioId: family === "iea" ? "nze" : "net-zero" };
    const result = compareResearch(second, b, snapshotResearch(input, a), now);
    assert.equal(result.status, "aligned"); assert.equal(result.delta, null);
  }
});
test("two-paper export and resume retain provenance, assumptions, raw inputs and gaps in every format", () => {
  const paper = buildClimateWorkpaper(second, other, now, ref);
  for (const exported of [workpaperMarkdown(paper), workpaperCsv(paper), JSON.stringify(paper)]) {
    for (const token of ["个人条件假设A", "个人条件假设B", "SSP2-4.5", "SSP5-8.5", "人民币万元", "当前稿", "参考稿"]) assert.ok(exported.includes(token), token);
  }
  const restored = importClimateWorkpaper(JSON.stringify(paper));
  assert.deepEqual(restored.reference, ref);
  assert.deepEqual(restored.input, second);
  assert.equal(buildClimateWorkpaper(restored.input, restored.context, now, restored.reference).comparison?.delta, 6);
  assert.throws(() => importClimateWorkpaper(JSON.stringify({ ...paper, comparison: { ...paper.comparison, unit: "美元" } })), /单位不兼容/);
  const stale = { ...ref, scenario: { ...ref.scenario, version: "旧资料版本" } };
  const old = buildClimateWorkpaper(second, other, now, stale);
  assert.ok(workpaperMarkdown(old).includes("旧资料版本"));
  assert.ok(workpaperCsv(old).includes("旧资料版本"));
  assert.equal(importClimateWorkpaper(JSON.stringify(old)).reference?.scenario.version, "旧资料版本");
  const checkedReference = snapshotResearch(markPersonalCheck(input, context, "risk", now), context);
  const checkedCurrent = markPersonalCheck(second, other, "impact", now);
  const checkedPaper = buildClimateWorkpaper(checkedCurrent, other, now, checkedReference);
  const resumed = importClimateWorkpaper(JSON.stringify({ ...checkedPaper, comparison: { ...checkedPaper.comparison, delta: 999999 } }));
  assert.equal(resumed.input.personalChecks, undefined);
  assert.equal(resumed.reference?.input.personalChecks, undefined);
  assert.equal(buildClimateWorkpaper(resumed.input, resumed.context, now, resumed.reference).comparison?.delta, 6);
  const malicious = buildClimateWorkpaper(second, other, now, snapshotResearch({ ...input, entity: '=HYPERLINK("https://example.com")' }, context));
  assert.ok(workpaperCsv(malicious).includes('"\'=HYPERLINK(""https://example.com"")"'));
});
