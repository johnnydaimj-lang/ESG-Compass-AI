import { calculateOperations, SCENARIO_CATALOG } from "./climate-lab-model";
import type { WorkpaperContext, WorkpaperInput } from "./climate-workpaper";

export const RESEARCH_VERSION = "personal-research-3";
export type ResearchClaim = "risk" | "impact" | "response";
export const CLAIM_LABELS = { risk: "风险识别", impact: "影响判断", response: "应对措施" } as const;
export const EVIDENCE_KINDS = { reported: "资料中的事实", assumption: "个人假设", analysis: "分析推论" } as const;
export interface ResearchEvidence { kind: keyof typeof EVIDENCE_KINDS; source: string; locator: string; documentDate: string }
export interface PersonalCheck { basis: string; checkedAt: string }
export interface ConditionalInput { enabled: boolean; downtimeDays: string; dailyMargin: string; repairCost: string; basis: string }
export const EMPTY_CONDITIONAL: ConditionalInput = { enabled: false, downtimeDays: "", dailyMargin: "", repairCost: "", basis: "" };
const statements = { risk: "dependency", impact: "impact", response: "response" } as const;
const notes = { risk: "riskEvidence", impact: "impactEvidence", response: "responseEvidence" } as const;
const day = (now: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(now);
function validDay(value: string) { return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value; }

export function researchEvidence(input: WorkpaperInput, claim: ResearchClaim): ResearchEvidence {
  return { kind: "analysis", source: "", locator: "", documentDate: "", ...input.evidenceDetails?.[claim] };
}

export function conditionalCalculation(input: WorkpaperInput, context: WorkpaperContext) {
  const values = input.conditional ?? EMPTY_CONDITIONAL;
  const missing: string[] = [], errors: string[] = [];
  const formula = "停工天数 × 每日贡献毛利 + 一次性修复支出";
  const unit = "人民币万元";
  const limits = "单次指定条件下的贡献毛利减少与修复支出合计；未含发生概率、持续费用、税项、保险或措施收益，不是年均预期损失、公允价值或会计确认金额。";
  if (!values.enabled) return { status: "not_requested" as const, formula, unit, limits, missing, errors, basis: "", result: null };
  if (context.family !== "ipcc" || !/高温|洪水|降雨|风暴|山火|沿海|干旱|缺水/.test(context.risk))
    errors.push("本轮条件测算仅支持IPCC物理风险下的单次停工；当前路径请保留定性分析。");
  const numbers: number[] = [];
  for (const [key, label, max] of [["downtimeDays", "停工天数", 365], ["dailyMargin", "每日贡献毛利", 1e9], ["repairCost", "一次性修复支出", 1e12]] as const) {
    const raw = values[key].trim();
    if (!raw) { missing.push(label); numbers.push(NaN); continue; }
    const number = Number(raw);
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) || !Number.isFinite(number) || number < 0 || number > max)
      errors.push(`${label}须为0至${max}之间的数字，不含千分位。`);
    numbers.push(number);
  }
  if (!values.basis.trim()) missing.push("测算依据或假设理由");
  const result = !errors.length && !missing.length
    ? { contributionMarginReduction: numbers[0] * numbers[1], repairCost: numbers[2],
      total: calculateOperations({ downtimeDays: numbers[0], dailyMargin: numbers[1], repairCost: numbers[2], protectedDays: 0, adaptationCost: 0 }).before,
      downtimeDays: numbers[0], dailyMargin: numbers[1] } : null;
  return { status: result ? "available" as const : errors.length ? "invalid" as const : "incomplete" as const,
    formula, unit, limits, missing, errors, basis: values.basis.trim(), result };
}

export function personalCheckIssues(input: WorkpaperInput, context: WorkpaperContext, claim: ResearchClaim, now = new Date()): string[] {
  const evidence = researchEvidence(input, claim), issues: string[] = [];
  if (!input[statements[claim]].trim()) issues.push("先填写这项判断。");
  if (!Object.hasOwn(EVIDENCE_KINDS, evidence.kind)) issues.push("请选择判断类别。");
  if (evidence.kind === "reported") {
    if (!evidence.source.trim()) issues.push("补充具体来源链接或文件名。");
    if (!evidence.locator.trim()) issues.push("补充页码、条款或段落定位。");
  } else if (!input[notes[claim]].trim()) issues.push("写明假设理由或分析推导。");
  if (evidence.documentDate && (!validDay(evidence.documentDate) || evidence.documentDate > day(now))) issues.push("资料日期无效或晚于自查日期；未知可留空。");
  if (claim === "impact" && input.conditional?.enabled) {
    const calculation = conditionalCalculation(input, context);
    issues.push(...calculation.errors, ...calculation.missing.map(label => `条件测算待补：${label}`));
  }
  return issues;
}

// Exact canonical input, not a short collision-prone hash or an authenticity seal.
export function personalCheckBasis(input: WorkpaperInput, context: WorkpaperContext, claim: ResearchClaim): string {
  const catalog = SCENARIO_CATALOG[context.family], scenario = catalog.scenarios.find(item => item.id === context.scenarioId);
  return JSON.stringify({ version: RESEARCH_VERSION, claim,
    boundary: [input.entity, input.period, input.scope, input.business, input.rationale],
    context: [context.family, context.scenarioId, context.horizon, context.risk, context.latitude, context.longitude],
    scenarioEvidence: [catalog.version, scenario?.sourceUrl, scenario?.sourceSection, scenario?.verifiedAt, scenario?.officialQuote],
    statement: input[statements[claim]], evidence: researchEvidence(input, claim), note: input[notes[claim]],
    responseStatus: claim === "response" ? input.responseStatus : null,
    conditional: claim === "impact" && input.conditional?.enabled ? input.conditional : null });
}

export function personalCheckState(input: WorkpaperInput, context: WorkpaperContext, claim: ResearchClaim, now = new Date()) {
  const record = input.personalChecks?.[claim], issues = personalCheckIssues(input, context, claim, now);
  if (!record) return { status: "pending" as const, label: "待个人自查", checkedAt: null, issues };
  const timestamp = Date.parse(record.checkedAt);
  if (!Number.isFinite(timestamp) || timestamp > now.getTime() || record.basis !== personalCheckBasis(input, context, claim) || issues.length)
    return { status: "changed" as const, label: "需重新自查", checkedAt: record.checkedAt, issues };
  return { status: "self_checked" as const, label: "已个人自查（非独立核验）", checkedAt: record.checkedAt, issues };
}

export function markPersonalCheck(input: WorkpaperInput, context: WorkpaperContext, claim: ResearchClaim, now = new Date()): WorkpaperInput {
  const issues = personalCheckIssues(input, context, claim, now);
  if (issues.length) throw new Error(issues[0]);
  return { ...input, personalChecks: { ...input.personalChecks, [claim]: { basis: personalCheckBasis(input, context, claim), checkedAt: now.toISOString() } } };
}
