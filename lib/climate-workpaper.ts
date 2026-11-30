import { SCENARIO_CATALOG, type ScenarioFamily } from "./climate-lab-model";

export interface WorkpaperContext {
  family: ScenarioFamily;
  scenarioId: string;
  horizon: string;
  risk: string;
  latitude: number;
  longitude: number;
}
export interface WorkpaperInput {
  entity: string;
  period: string;
  scope: string;
  business: string;
  rationale: string;
  dependency: string;
  impact: string;
  response: string;
  responseStatus: "unknown" | "considered" | "planned" | "implemented";
  riskEvidence: string;
  impactEvidence: string;
  responseEvidence: string;
}
export const EMPTY_WORKPAPER: WorkpaperInput = {
  entity: "", period: "", scope: "", business: "", rationale: "", dependency: "", impact: "", response: "",
  responseStatus: "unknown", riskEvidence: "", impactEvidence: "", responseEvidence: "",
};
export const RESPONSE_STATUS = { unknown: "待确认", considered: "考虑中的措施", planned: "企业填报的计划", implemented: "企业填报的已实施措施" } as const;
const clean = (value: string) => value.trim();
const text = (value: string) => clean(value) || "待补充";

// Qualitative draft only. No calculator defaults, third-party cases or model losses are accepted.
export function buildClimateWorkpaper(input: WorkpaperInput, context: WorkpaperContext) {
  const catalog = SCENARIO_CATALOG[context.family];
  const scenario = catalog.scenarios.find((item) => item.id === context.scenarioId);
  if (!scenario || !Number.isFinite(context.latitude) || Math.abs(context.latitude) > 90 || !Number.isFinite(context.longitude) || Math.abs(context.longitude) > 180) throw new Error("无效的情景或项目坐标");
  if (!(context.family === "ipcc" ? ["2021–2040", "2041–2060", "2081–2100"] : ["2030", "2050"]).includes(context.horizon)) throw new Error("无效的分析期限");
  if (!Object.hasOwn(RESPONSE_STATUS, input.responseStatus)) throw new Error("无效的措施状态");
  const gaps: string[] = [];
  for (const [key, label] of [["entity", "报告主体"], ["period", "报告期间"], ["scope", "分析范围"], ["business", "业务与经营依赖背景"], ["rationale", "情景与分析期限选择理由"], ["dependency", "风险识别依据与经营依赖"], ["impact", "可能经营与财务影响"], ["response", "应对措施"], ["riskEvidence", "风险识别的企业证据"], ["impactEvidence", "影响判断的企业证据"], ["responseEvidence", "措施状态与效果的企业证据"]] as const) {
    if (!clean(input[key])) gaps.push(`待补充：${label}`);
  }
  if (input.responseStatus === "unknown") gaps.push("措施状态待确认");
  gaps.push("企业输入及所填证据尚未经独立核验；重要性、可能性、影响程度和韧性结论待企业评估。",
    "未将当地气候投影或CLIMADA结果接入本底稿；坐标仅标识分析背景，不证明当地风险。",
    "尚未完成对照情景分析；短中长期定义、价值链覆盖及适用披露标准版本待补充。",
    "本批为定性草稿；教学金额、期望损失、公允价值及其他企业案例均未导入。");
  const evidence = [
    { id: "scenario-1", role: "scenario_reference", description: `${catalog.name} / ${catalog.version} / ${scenario.label}`, source: scenario.sourceUrl, locator: scenario.sourceSection, verifiedAt: scenario.verifiedAt },
    { id: "enterprise-risk", role: "user_supplied_unverified", description: "风险识别依据", source: text(input.riskEvidence) },
    { id: "enterprise-impact", role: "user_supplied_unverified", description: "影响判断依据", source: text(input.impactEvidence) },
    { id: "enterprise-response", role: "user_supplied_unverified", description: "措施依据", source: text(input.responseEvidence) },
  ];
  const rows = [
    { id: "risk-1", subject: context.risk, statement: text(input.dependency), status: "企业填写，待核验", evidenceIds: ["enterprise-risk"], scenarioRef: "scenario-1" },
    { id: "impact-1", subject: "可能经营与财务影响", statement: text(input.impact), status: "定性判断，待核验", evidenceIds: ["enterprise-impact"], scenarioRef: "scenario-1" },
    { id: "response-1", subject: "应对措施", statement: text(input.response), status: RESPONSE_STATUS[input.responseStatus], evidenceIds: ["enterprise-response"], scenarioRef: "scenario-1" },
  ];
  return { schemaVersion: 1, templateVersion: "qualitative-1", status: "draft_unreviewed", mode: "qualitative_only",
    boundary: { entity: text(input.entity), period: text(input.period), scope: text(input.scope), business: text(input.business) },
    context: { ...context, family: catalog.name, version: catalog.version, scenario: scenario.label, source: scenario.sourceUrl, rationale: text(input.rationale) },
    input: { ...input }, rows, evidence, gaps,
    limits: "仅为报告准备底稿，不构成已完成的企业风险评估、会计结论、鉴证或完整披露合规声明。" };
}
export type ClimateWorkpaper = ReturnType<typeof buildClimateWorkpaper>;

export function workpaperMarkdown(paper: ClimateWorkpaper) {
  return ["# 企业气候风险分析底稿", "状态：未复核草稿 · 仅定性分析", "",
    "## 范围与方法", `报告主体：${paper.boundary.entity}`, `报告期间：${paper.boundary.period}`, `分析范围：${paper.boundary.scope}`, `业务背景（企业填写）：${paper.boundary.business}`, "",
    "## 情景与分析期限", `${paper.context.family} / ${paper.context.version} / ${paper.context.scenario}；分析期限：${paper.context.horizon}。 [scenario-1]`,
    `项目坐标（企业输入）：${paper.context.latitude}, ${paper.context.longitude}；不代表已验证气候数据覆盖。`,
    `选择理由（企业填写）：${paper.context.rationale}`, "",
    ...paper.rows.flatMap((row) => [`## ${row.subject} [${row.id}]`, `状态：${row.status}`, row.statement, `依据：${row.evidenceIds.join(", ")}；情景：${row.scenarioRef}`, ""]),
    "## 依据清单", ...paper.evidence.map((item) => `- [${item.id}] ${item.description}：${item.source}${"locator" in item ? `；定位：${item.locator}；原文核对：${item.verifiedAt}` : "（企业提供，未核验）"}`), "",
    "## 缺口及后续评估", ...paper.gaps.map((gap) => `- ${gap}`), "", paper.limits, ""].join("\n");
}
function csvCell(value: string) {
  // Quoting alone does not prevent spreadsheet formula execution, including control-prefixed values.
  const safe = /^[\s\u0000-\u001f]*[=+@-]/u.test(value) || /^[\t\r\n]/u.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function workpaperCsv(paper: ClimateWorkpaper) {
  const rows = [["主体", "报告期间", "范围", "情景与分析期限", "条目ID", "事项", "企业填写内容", "状态", "依据ID", "依据内容", "缺口"],
    ...paper.rows.map((row) => [paper.boundary.entity, paper.boundary.period, paper.boundary.scope, `${paper.context.family} / ${paper.context.version} / ${paper.context.scenario} / ${paper.context.horizon}`, row.id, row.subject, row.statement, row.status, [row.scenarioRef, ...row.evidenceIds].join(";"), paper.evidence.filter((item) => [row.scenarioRef, ...row.evidenceIds].includes(item.id)).map((item) => `[${item.id}] ${item.source}`).join(";"), paper.gaps.join("；")])];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
