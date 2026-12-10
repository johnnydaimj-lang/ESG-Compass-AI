import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_WORKPAPER, buildClimateWorkpaper, workpaperCsv, workpaperMarkdown, type WorkpaperInput, type WorkpaperContext } from "../lib/climate-workpaper";
import { EMPTY_CONDITIONAL, conditionalCalculation, markPersonalCheck, personalCheckState, type ResearchClaim } from "../lib/climate-research";

const context: WorkpaperContext = { family: "ipcc", scenarioId: "ssp245", horizon: "2041–2060", risk: "洪水", latitude: 31, longitude: 121 };
const now = new Date("2026-12-10T04:00:00Z");
const input: WorkpaperInput = { ...EMPTY_WORKPAPER, entity: "虚拟研究对象", period: "2026", scope: "单个厂房", dependency: "道路中断影响进货", impact: "可能减少产出", response: "考虑储备", riskEvidence: "物流依赖的分析", impactEvidence: "没有替代路线的假设", responseEvidence: "库存可能缓冲影响" };
const calculated: WorkpaperInput = { ...input, conditional: { enabled: true, downtimeDays: "3", dailyMargin: "2", repairCost: "4", basis: "个人测试假设，并非历史事实" } };
const claims: ResearchClaim[] = ["risk", "impact", "response"];
function checked() { return claims.reduce((value, claim) => markPersonalCheck(value, context, claim, now), input); }
const states = (value: WorkpaperInput, ctx = context) => claims.map(claim => personalCheckState(value, ctx, claim, now).status);

test("optional calculation keeps blanks unknown, accepts explicit zero, and computes a hand-checked example", () => {
  assert.equal(conditionalCalculation(input, context).result, null);
  assert.equal(conditionalCalculation({ ...input, conditional: { ...EMPTY_CONDITIONAL, enabled: true } }, context).result, null);
  assert.equal(conditionalCalculation(calculated, context).result?.total, 10);
  assert.equal(conditionalCalculation(calculated, context).result?.contributionMarginReduction, 6);
  assert.equal(conditionalCalculation({ ...calculated, conditional: { ...calculated.conditional!, downtimeDays: "0", dailyMargin: "0", repairCost: "0" } }, context).result?.total, 0);
  assert.equal(conditionalCalculation({ ...calculated, conditional: { ...calculated.conditional!, basis: " " } }, context).result, null);
  assert.equal(conditionalCalculation({ ...calculated, conditional: { ...calculated.conditional!, enabled: false } }, context).result, null);
});
test("invalid numbers and incompatible scenarios cannot produce a financial result", () => {
  for (const raw of ["-1", "366", "NaN", "Infinity", "0x10", "1e2", "1,000", "abc"]) {
    const result = conditionalCalculation({ ...calculated, conditional: { ...calculated.conditional!, downtimeDays: raw } }, context);
    assert.equal(result.result, null, raw);
    assert.ok(result.errors.length, raw);
  }
  assert.equal(conditionalCalculation(calculated, { ...context, family: "ngfs" }).result, null);
  assert.equal(conditionalCalculation(calculated, { ...context, risk: "碳价" }).result, null);
});
test("facts need traceable sources and location; assumptions need rationale, not invented document dates", () => {
  const fact: WorkpaperInput = { ...input, evidenceDetails: { risk: { kind: "reported", source: "", locator: "", documentDate: "" } } };
  assert.throws(() => markPersonalCheck(fact, context, "risk", now), /来源/);
  const located = { ...fact, evidenceDetails: { risk: { kind: "reported" as const, source: "公开报告.pdf", locator: "第3页", documentDate: "" } } };
  assert.equal(personalCheckState(markPersonalCheck(located, context, "risk", now), context, "risk", now).status, "self_checked");
  for (const date of ["2026-02-30", "2026-12-11", "garbage"]) {
    assert.throws(() => markPersonalCheck({ ...located, evidenceDetails: { risk: { ...located.evidenceDetails.risk, documentDate: date } } }, context, "risk", now), /日期/);
  }
  assert.throws(() => markPersonalCheck({ ...input, riskEvidence: "" }, context, "risk", now), /理由/);
  assert.throws(() => markPersonalCheck({ ...input, dependency: "" }, context, "risk", now), /判断/);
});
test("checks are tied to exact inputs; row edits are selective and boundary changes affect all", () => {
  const original = checked();
  assert.deepEqual(states(original), ["self_checked", "self_checked", "self_checked"]);
  assert.deepEqual(states({ ...original, dependency: "新的风险判断" }), ["changed", "self_checked", "self_checked"]);
  assert.deepEqual(states({ ...original, entity: "另一项目" }), ["changed", "changed", "changed"]);
  assert.deepEqual(states(original, { ...context, scenarioId: "ssp585" }), ["changed", "changed", "changed"]);
  assert.deepEqual(states({ ...original, conditional: calculated.conditional }), ["self_checked", "changed", "self_checked"]);
  assert.deepEqual(states({ ...original, responseStatus: "implemented" }), ["self_checked", "self_checked", "changed"]);
  const forged = { ...original, personalChecks: { ...original.personalChecks, risk: { ...original.personalChecks!.risk!, checkedAt: "2099-01-01T00:00:00Z" } } };
  assert.equal(states(forged)[0], "changed");
  assert.deepEqual(states(original), ["self_checked", "self_checked", "self_checked"]);
  assert.equal(input.personalChecks, undefined);
});
test("all exports retain personal checks, units, formula and missing data without claiming approval", () => {
  const value = markPersonalCheck(calculated, context, "impact", now);
  const paper = buildClimateWorkpaper(value, context, now);
  for (const output of [workpaperMarkdown(paper), workpaperCsv(paper), JSON.stringify(paper)]) {
    assert.ok(output.includes("个人假设") || output.includes("分析推论"));
    assert.ok(output.includes("非独立核验"));
    assert.ok(output.includes("人民币万元"));
    assert.ok(output.includes("停工天数 × 每日贡献毛利"));
    assert.ok(output.includes("个人测试假设"));
    assert.ok(output.includes("不代表") || output.includes("不是"));
  }
  assert.equal(paper.status, "draft_unreviewed");
  assert.equal(paper.mode, "conditional_calculation");
  assert.equal(paper.reviewSummary.checked, 1);
  assert.ok(!workpaperMarkdown(buildClimateWorkpaper(input, context, now)).includes("## 条件测算"));
  const incomplete = buildClimateWorkpaper({ ...calculated, conditional: { ...calculated.conditional!, dailyMargin: "" } }, context, now);
  assert.equal(incomplete.calculation.result, null);
  assert.ok(workpaperMarkdown(incomplete).includes("停工天数=3；每日贡献毛利（万元）=待补充"));
  assert.ok(workpaperCsv(incomplete).includes('"3","","4"'));
});
