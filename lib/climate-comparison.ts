import { SCENARIO_CATALOG } from "./climate-lab-model";
import { conditionalCalculation, personalCheckState } from "./climate-research";
import type { WorkpaperInput, WorkpaperContext } from "./climate-workpaper";

export interface ScenarioStamp { version: string; label: string; source: string; locator: string; officialQuote: string; verifiedAt: string }
export function scenarioStamp(context: WorkpaperContext): ScenarioStamp {
  const catalog = SCENARIO_CATALOG[context.family];
  const scenario = catalog.scenarios.find(item => item.id === context.scenarioId);
  if (!scenario) throw new Error("情景路径不在当前目录中。");
  return { version: catalog.version, label: scenario.label, source: scenario.sourceUrl,
    locator: scenario.sourceSection, officialQuote: scenario.officialQuote, verifiedAt: scenario.verifiedAt };
}
export interface ResearchSnapshot {
  context: WorkpaperContext;
  input: WorkpaperInput;
  scenario: ReturnType<typeof scenarioStamp>;
}
export function snapshotResearch(input: WorkpaperInput, context: WorkpaperContext): ResearchSnapshot {
  return structuredClone({ input, context, scenario: scenarioStamp(context) });
}
export function comparisonDraft(input: WorkpaperInput): WorkpaperInput {
  // Only common business context survives; path-dependent claims must be written afresh.
  return { entity: input.entity, period: input.period, scope: input.scope, business: input.business,
    rationale: "", dependency: "", impact: "", response: "", responseStatus: "unknown",
    riskEvidence: "", impactEvidence: "", responseEvidence: "",
    ...(input.conditional?.enabled ? { conditional: { enabled: true, downtimeDays: "", repairCost: "", basis: "", dailyMargin: input.conditional.dailyMargin } } : {}) };
}
export function compareResearch(input: WorkpaperInput, context: WorkpaperContext, reference: ResearchSnapshot, now = new Date()) {
  const alignmentIssues: string[] = [];
  for (const [key, label] of [["entity", "研究对象"], ["period", "研究期间"], ["scope", "分析范围"], ["business", "业务背景"]] as const) {
    if (!input[key].trim() || !reference.input[key].trim()) alignmentIssues.push(`两稿均需填写${label}。`);
    else if (input[key].trim() !== reference.input[key].trim()) alignmentIssues.push(`${label}不一致。`);
  }
  for (const [key, label] of [["family", "情景体系"], ["horizon", "期限"], ["risk", "风险类型"], ["latitude", "纬度"], ["longitude", "经度"]] as const)
    if (context[key] !== reference.context[key]) alignmentIssues.push(`${label}不一致。`);
  if (context.scenarioId === reference.context.scenarioId && context.family === reference.context.family) alignmentIssues.push("请选择不同的情景路径。");
  if (JSON.stringify(reference.scenario) !== JSON.stringify(scenarioStamp(reference.context))) alignmentIssues.push("参考稿情景资料版本已变化，需按原资料重新核对。");
  const currentScenario = scenarioStamp(context), referenceCalculation = conditionalCalculation(reference.input, reference.context), currentCalculation = conditionalCalculation(input, context);
  const numericIssues = [...alignmentIssues];
  if (!reference.input.rationale.trim() || !input.rationale.trim()) numericIssues.push("两稿均需说明情景选择理由。");
  if (!referenceCalculation.result || !currentCalculation.result) numericIssues.push("两稿均需适用且完整的条件测算；缺项不补零。");
  if (referenceCalculation.result && currentCalculation.result && referenceCalculation.result.dailyMargin !== currentCalculation.result.dailyMargin)
    numericIssues.push("每日贡献毛利不一致，需统一经营口径后再比较金额。");
  return { status: alignmentIssues.length ? "not_aligned" as const : "aligned" as const,
    reference, currentScenario, alignmentIssues, numericIssues,
    referenceCalculation, currentCalculation,
    referenceChecks: (["risk", "impact", "response"] as const).map(claim => ({ claim, ...personalCheckState(reference.input, reference.context, claim, now) })),
    delta: !numericIssues.length && referenceCalculation.result && currentCalculation.result ? currentCalculation.result.total - referenceCalculation.result.total : null,
    unit: "人民币万元", metric: "单次条件下的贡献毛利减少与一次性修复支出合计",
    limits: "差额=当前稿−参考稿，仅反映所填条件假设；未将机构路径转换为停工、发生概率或预计损失，不能据此判断哪条情景更可能或已实现韧性。" };
}
