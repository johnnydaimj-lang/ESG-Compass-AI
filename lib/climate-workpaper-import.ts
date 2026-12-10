import { SCENARIO_CATALOG, type ScenarioFamily } from "./climate-lab-model";
import { EMPTY_WORKPAPER, RESPONSE_STATUS, buildClimateWorkpaper, type WorkpaperContext, type WorkpaperInput } from "./climate-workpaper";
import { EVIDENCE_KINDS } from "./climate-research";
import type { ResearchSnapshot } from "./climate-comparison";

export const MAX_WORKPAPER_BYTES = 1024 * 1024;
export interface ResearchSession { input: WorkpaperInput; context: WorkpaperContext; reference?: ResearchSnapshot }
function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label}格式无效。`);
  return value as Record<string, unknown>;
}
function string(value: unknown, label: string, max = 4000) {
  if (typeof value !== "string" || value.length > max) throw new Error(`${label}须为不超过${max}字的文本。`);
  return value;
}
function readInput(value: unknown): WorkpaperInput {
  const raw = object(value, "底稿输入"), input = { ...EMPTY_WORKPAPER };
  for (const key of ["entity", "period", "scope", "business", "rationale", "dependency", "impact", "response", "riskEvidence", "impactEvidence", "responseEvidence"] as const)
    input[key] = string(raw[key], key, key === "entity" || key === "period" ? 1000 : 4000);
  if (typeof raw.responseStatus !== "string" || !Object.hasOwn(RESPONSE_STATUS, raw.responseStatus)) throw new Error("措施状态无效。");
  input.responseStatus = raw.responseStatus as WorkpaperInput["responseStatus"];
  if (raw.evidenceDetails !== undefined) {
    const details = object(raw.evidenceDetails, "依据"), parsed: NonNullable<WorkpaperInput["evidenceDetails"]> = {};
    for (const claim of ["risk", "impact", "response"] as const) if (details[claim] !== undefined) {
      const item = object(details[claim], "依据条目");
      if (typeof item.kind !== "string" || !Object.hasOwn(EVIDENCE_KINDS, item.kind)) throw new Error("判断类别无效。");
      parsed[claim] = { kind: item.kind as keyof typeof EVIDENCE_KINDS, source: string(item.source, "来源", 2000), locator: string(item.locator, "定位", 1000), documentDate: string(item.documentDate, "资料日期", 10) };
    }
    input.evidenceDetails = parsed;
  }
  if (raw.conditional !== undefined) {
    const item = object(raw.conditional, "条件测算");
    if (typeof item.enabled !== "boolean") throw new Error("条件测算开关无效。");
    input.conditional = { enabled: item.enabled, downtimeDays: string(item.downtimeDays, "停工天数", 30), dailyMargin: string(item.dailyMargin, "每日贡献毛利", 30), repairCost: string(item.repairCost, "修复支出", 30), basis: string(item.basis, "测算依据") };
  }
  // Never import reviews, generated totals, eligibility or verification claims from a file.
  return input;
}
function readContext(value: unknown, exported = false): WorkpaperContext {
  const raw = object(value, "情景设置");
  const family = (exported ? raw.familyKey ?? (typeof raw.family === "string" ? raw.family.toLowerCase() : "") : raw.family) as ScenarioFamily;
  if (typeof family !== "string" || !Object.hasOwn(SCENARIO_CATALOG, family)) throw new Error("情景体系无效。");
  const context = { family, scenarioId: string(raw.scenarioId, "路径", 100), horizon: string(raw.horizon, "期限", 100), risk: string(raw.risk, "风险", 100), latitude: raw.latitude, longitude: raw.longitude };
  if (typeof context.latitude !== "number" || typeof context.longitude !== "number") throw new Error("坐标须为数字。");
  const physical = ["高温", "洪水", "洪水与降雨", "风暴与强风", "山火", "沿海淹没", "干旱与缺水"];
  if (!(family === "ipcc" ? physical : ["碳成本", "能源与技术转型"]).includes(context.risk)) throw new Error("风险类型与情景体系不匹配。");
  const result = context as WorkpaperContext;
  buildClimateWorkpaper(EMPTY_WORKPAPER, result);
  if (exported && (raw.version !== SCENARIO_CATALOG[family].version || raw.source !== SCENARIO_CATALOG[family].scenarios.find(item => item.id === result.scenarioId)?.sourceUrl))
    throw new Error("情景资料版本或来源与当前目录不兼容，请先核对原底稿。");
  return result;
}
function checkDeclaredUnit(value: unknown) {
  if (value && typeof value === "object" && !Array.isArray(value) && Object.hasOwn(value, "unit") && (value as Record<string, unknown>).unit !== "人民币万元")
    throw new Error("此底稿的金额单位不兼容；当前仅支持人民币万元，请核对原始金额，不能直接换用单位。");
}
export function importClimateWorkpaper(text: string): ResearchSession {
  if (new TextEncoder().encode(text).length > MAX_WORKPAPER_BYTES) throw new Error("底稿文件超过1MB，请使用单份JSON底稿。");
  let parsed: unknown;
  try { parsed = JSON.parse(text.replace(/^\uFEFF/, ""), (key, value) => {
    if (["__proto__", "constructor", "prototype"].includes(key)) throw new Error("危险字段");
    return value;
  }); } catch { throw new Error("无法读取JSON底稿，请选择本实验室导出的完整JSON文件。"); }
  const root = object(parsed, "底稿");
  const versions: Record<number, string> = { 1: "qualitative-1", 2: "personal-research-2", 3: "personal-research-3" };
  if (typeof root.schemaVersion !== "number" || !Object.hasOwn(versions, root.schemaVersion) || root.templateVersion !== versions[root.schemaVersion]) throw new Error("底稿版本暂不支持。");
  checkDeclaredUnit(root.calculation);
  const session: ResearchSession = { input: readInput(root.input), context: readContext(root.context, true) };
  if (root.schemaVersion === 3 && root.comparison !== undefined && root.comparison !== null) {
    const comparison = object(root.comparison, "情景对照");
    for (const value of [comparison, comparison.referenceCalculation, comparison.currentCalculation]) checkDeclaredUnit(value);
    const raw = object(comparison.reference, "参考稿"), stamp = object(raw.scenario, "参考资料版本");
    const reference: ResearchSnapshot = { input: readInput(raw.input), context: readContext(raw.context), scenario: {
      version: string(stamp.version, "版本", 200), label: string(stamp.label, "情景名称", 200), source: string(stamp.source, "情景来源", 2000), locator: string(stamp.locator, "情景定位", 1000), officialQuote: string(stamp.officialQuote, "情景原文", 4000), verifiedAt: string(stamp.verifiedAt, "情景资料核对日期", 10) } };
    session.reference = reference;
  }
  return session;
}
