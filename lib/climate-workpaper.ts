import { SCENARIO_CATALOG, type ScenarioFamily } from "./climate-lab-model";
import { compareResearch, type ResearchSnapshot } from "./climate-comparison";
import { CLAIM_LABELS, EVIDENCE_KINDS, RESEARCH_VERSION, conditionalCalculation, researchEvidence, personalCheckState,
  type ResearchClaim, type ResearchEvidence, type PersonalCheck, type ConditionalInput } from "./climate-research";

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
  evidenceDetails?: Partial<Record<ResearchClaim, ResearchEvidence>>;
  personalChecks?: Partial<Record<ResearchClaim, PersonalCheck>>;
  conditional?: ConditionalInput;
}
export const EMPTY_WORKPAPER: WorkpaperInput = {
  entity: "", period: "", scope: "", business: "", rationale: "", dependency: "", impact: "", response: "",
  responseStatus: "unknown", riskEvidence: "", impactEvidence: "", responseEvidence: "",
};
export const RESPONSE_STATUS = { unknown: "待确认", considered: "考虑中的措施", planned: "计划中的措施", implemented: "已实施（个人记录）" } as const;
const clean = (value: string) => value.trim();
const text = (value: string) => clean(value) || "待补充";

// Personal research only; defaults, third-party cases and hazard-derived losses are never imported.
export function buildClimateWorkpaper(input: WorkpaperInput, context: WorkpaperContext, now = new Date(), reference?: ResearchSnapshot) {
  const catalog = SCENARIO_CATALOG[context.family];
  const scenario = catalog.scenarios.find((item) => item.id === context.scenarioId);
  if (!scenario || !Number.isFinite(context.latitude) || Math.abs(context.latitude) > 90 || !Number.isFinite(context.longitude) || Math.abs(context.longitude) > 180) throw new Error("无效的情景或项目坐标");
  if (!(context.family === "ipcc" ? ["2021–2040", "2041–2060", "2081–2100"] : ["2030", "2050"]).includes(context.horizon)) throw new Error("无效的分析期限");
  if (!Object.hasOwn(RESPONSE_STATUS, input.responseStatus)) throw new Error("无效的措施状态");
  const gaps: string[] = [];
  for (const [key, label] of [["entity", "研究对象"], ["period", "研究期间"], ["scope", "分析范围"], ["business", "业务与经营依赖背景"], ["rationale", "情景与分析期限选择理由"], ["dependency", "风险识别依据与经营依赖"], ["impact", "可能经营与财务影响"], ["response", "应对措施"]] as const) {
    if (!clean(input[key])) gaps.push(`待补充：${label}`);
  }
  if (input.responseStatus === "unknown") gaps.push("措施状态待确认");
  gaps.push("个人输入及所填证据尚未经独立核验；重要性、可能性、影响程度和韧性结论仍待评估。",
    "未将当地气候投影或CLIMADA结果接入本底稿；坐标仅标识分析背景，不证明当地风险。",
    "短中长期定义、价值链覆盖及适用披露标准版本待补充；两稿对照仍不构成完整韧性评估。",
    "教学金额、期望损失、公允价值及其他企业案例均未导入。");
  const calculation = conditionalCalculation(input, context);
  const comparison = reference ? compareResearch(input, context, reference, now) : null;
  if (!comparison) gaps.push("尚未建立对照情景底稿。");
  else gaps.push(...comparison.alignmentIssues.map(issue => `情景对照：${issue}`), ...comparison.numericIssues.filter(issue => !comparison.alignmentIssues.includes(issue)).map(issue => `金额对照：${issue}`));
  gaps.push(...calculation.errors, ...calculation.missing.map(label => `条件测算待补：${label}`));
  const claims: ResearchClaim[] = ["risk", "impact", "response"];
  const reviews = Object.fromEntries(claims.map(claim => [claim, personalCheckState(input, context, claim, now)])) as Record<ResearchClaim, ReturnType<typeof personalCheckState>>;
  for (const claim of claims) gaps.push(...reviews[claim].issues.map(issue => `${CLAIM_LABELS[claim]}：${issue}`));
  const evidenceFields = { risk: "riskEvidence", impact: "impactEvidence", response: "responseEvidence" } as const;
  const evidence = [
    { id: "scenario-1", role: "scenario_reference", description: `${catalog.name} / ${catalog.version} / ${scenario.label}`, source: String(scenario.sourceUrl), locator: String(scenario.sourceSection), verifiedAt: String(scenario.verifiedAt) },
    ...claims.map(claim => { const detail = researchEvidence(input, claim); return {
      id: `enterprise-${claim}`, role: "user_supplied_unverified", description: `${CLAIM_LABELS[claim]}依据`,
      source: detail.source.trim() || text(input[evidenceFields[claim]]), locator: detail.locator.trim(),
      documentDate: detail.documentDate || null, kind: EVIDENCE_KINDS[detail.kind],
      note: text(input[evidenceFields[claim]]), review: reviews[claim] };
    }),
  ];
  const rows = [
    { id: "risk-1", subject: context.risk, statement: text(input.dependency), status: "研究记录，待验证", evidenceIds: ["enterprise-risk"], scenarioRef: "scenario-1" },
    { id: "impact-1", subject: "可能经营与财务影响", statement: text(input.impact), status: "定性判断，待核验", evidenceIds: ["enterprise-impact"], scenarioRef: "scenario-1" },
    { id: "response-1", subject: "应对措施", statement: text(input.response), status: RESPONSE_STATUS[input.responseStatus], evidenceIds: ["enterprise-response"], scenarioRef: "scenario-1" },
  ].map((row, index) => ({ ...row, claim: claims[index], kind: EVIDENCE_KINDS[researchEvidence(input, claims[index]).kind], review: reviews[claims[index]] }));
  return { schemaVersion: 3, templateVersion: RESEARCH_VERSION, generatedAt: now.toISOString(), status: "draft_unreviewed",
    mode: calculation.result ? "conditional_calculation" : "qualitative_only",
    boundary: { entity: text(input.entity), period: text(input.period), scope: text(input.scope), business: text(input.business) },
    context: { ...context, familyKey: context.family, family: catalog.name, version: String(catalog.version), scenario: String(scenario.label), source: String(scenario.sourceUrl), rationale: text(input.rationale) },
    input: { ...input }, rows, evidence, calculation, comparison,
    reviewSummary: { checked: claims.filter(claim => reviews[claim].status === "self_checked").length,
      changed: claims.filter(claim => reviews[claim].status === "changed").length }, gaps,
    limits: "个人研究草稿；个人自查不代表原文独立核验、会计结论、鉴证或完整披露合规声明。" };
}
export type ClimateWorkpaper = ReturnType<typeof buildClimateWorkpaper>;

function referenceWorkpaper(paper: ClimateWorkpaper): ClimateWorkpaper | null {
  const reference = paper.comparison?.reference;
  if (!reference) return null;
  const result = buildClimateWorkpaper(reference.input, reference.context, new Date(paper.generatedAt));
  result.gaps = result.gaps.filter(gap => gap !== "尚未建立对照情景底稿。");
  // Preserve the captured source edition even if the local catalogue later changes.
  result.context = { ...result.context, version: reference.scenario.version, source: reference.scenario.source, scenario: reference.scenario.label };
  result.evidence[0] = { id: "scenario-1", role: "scenario_reference", description: `${result.context.family} / ${reference.scenario.version} / ${reference.scenario.label}`,
    source: reference.scenario.source, locator: reference.scenario.locator, verifiedAt: reference.scenario.verifiedAt };
  return result;
}

export function workpaperMarkdown(paper: ClimateWorkpaper): string {
  const comparison = paper.comparison, reference = referenceWorkpaper(paper);
  return ["# 气候风险研究底稿", `状态：未复核草稿 · ${paper.calculation.result ? "含个人假设的条件测算" : "定性分析"} · 已个人自查${paper.reviewSummary.checked}/3`, "",
    "## 范围与方法", `研究对象：${paper.boundary.entity}`, `研究期间：${paper.boundary.period}`, `分析范围：${paper.boundary.scope}`, `业务背景（个人记录）：${paper.boundary.business}`, "",
    "## 情景与分析期限", `${paper.context.family} / ${paper.context.version} / ${paper.context.scenario}；分析期限：${paper.context.horizon}。 [scenario-1]`,
    `项目坐标（个人输入）：${paper.context.latitude}, ${paper.context.longitude}；不代表已验证气候数据覆盖。`,
    `选择理由（个人记录）：${paper.context.rationale}`, "",
    ...paper.rows.flatMap((row) => [`## ${row.subject} [${row.id}]`, `类别：${row.kind}；状态：${row.status}；${row.review.label}${row.review.checkedAt ? `；记录时间：${row.review.checkedAt}` : ""}`, row.statement, `依据：${row.evidenceIds.join(", ")}；情景：${row.scenarioRef}`, ""]),
    "## 依据清单", ...paper.evidence.map((item) => `- [${item.id}] ${item.description}：${item.source}${"verifiedAt" in item ? `；定位：${item.locator}；原文核对：${item.verifiedAt}` : `；定位：${item.locator || "待补充"}；资料日期：${item.documentDate || "未知"}；${item.kind}；${item.review.label}；理由/摘录：${item.note}（个人提供，未独立核验）`}`), "",
    ...(paper.calculation.status !== "not_requested" ? ["## 条件测算（非预测）", paper.calculation.formula, `单位：${paper.calculation.unit}；依据/假设：${paper.calculation.basis || "待补充"}`,
      `原始输入：停工天数=${paper.input.conditional?.downtimeDays || "待补充"}；每日贡献毛利（万元）=${paper.input.conditional?.dailyMargin || "待补充"}；修复支出（万元）=${paper.input.conditional?.repairCost || "待补充"}。`,
      paper.calculation.result ? `停工${paper.calculation.result.downtimeDays}天 × 每日贡献毛利${paper.calculation.result.dailyMargin} + 修复支出${paper.calculation.result.repairCost} = ${paper.calculation.result.total}（${paper.calculation.unit}）` : "资料不全或不适用，未生成数值。", paper.calculation.limits, ""] : []),
    "## 缺口及后续评估", ...paper.gaps.map((gap) => `- ${gap}`), "", paper.limits, "",
    ...(comparison && reference ? ["## 同口径情景对照", `口径检查：${comparison.status === "aligned" ? "一致（判断仍待核验）" : "未对齐"}`,
      `差额（当前稿−参考稿）：${comparison.delta === null ? "未生成" : `${comparison.delta} ${comparison.unit}`}；指标：${comparison.metric}。`,
      ...comparison.alignmentIssues, ...comparison.numericIssues, comparison.limits, "",
      workpaperMarkdown(reference).replace(/^# 气候风险研究底稿/m, "### 参考稿（完整依据与缺口）").replace(/^## /gm, "#### ")] : [])].join("\n");
}
function csvCell(value: string) {
  // Quoting alone does not prevent spreadsheet formula execution, including control-prefixed values.
  const safe = /^[\s\u0000-\u001f]*[=+@-]/u.test(value) || /^[\t\r\n]/u.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function workpaperCsv(paper: ClimateWorkpaper) {
  const comparison = paper.comparison, reference = referenceWorkpaper(paper);
  function rowsFor(paper: ClimateWorkpaper, role: string): string[][] {
    return paper.rows.map((row) => [paper.boundary.entity, paper.boundary.period, paper.boundary.scope, `${paper.context.family} / ${paper.context.version} / ${paper.context.scenario} / ${paper.context.horizon}`, row.id, row.subject, row.statement, row.status, row.kind, row.review.label, row.review.checkedAt || "", [row.scenarioRef, ...row.evidenceIds].join(";"), paper.evidence.filter((item) => [row.scenarioRef, ...row.evidenceIds].includes(item.id)).map((item) => `[${item.id}] ${item.source}${"review" in item ? `；${item.locator}；${item.documentDate || "日期未知"}；${item.note}` : `；${item.locator}；原文核对：${item.verifiedAt}`}`).join(";"),
      row.claim === "impact" && paper.calculation.status !== "not_requested" ? paper.calculation.result ? String(paper.calculation.result.total) : "未计算" : "",
      row.claim === "impact" && paper.calculation.status !== "not_requested" ? paper.calculation.unit : "",
      row.claim === "impact" && paper.calculation.status !== "not_requested" ? `${paper.calculation.formula}；${paper.calculation.basis}；${paper.calculation.limits}` : "",
      ...(["downtimeDays", "dailyMargin", "repairCost"] as const).map(key => row.claim === "impact" && paper.input.conditional?.enabled ? paper.input.conditional[key] : ""), paper.gaps.join("；"), role,
      row.claim === "impact" && role === "当前稿" && comparison ? comparison.delta === null ? "未生成" : String(comparison.delta) : "",
      comparison ? `${comparison.metric}；${comparison.unit}；${comparison.limits}；${[...comparison.alignmentIssues, ...comparison.numericIssues].join("；")}` : ""]);
  }
  const rows = [["主体", "研究期间", "范围", "情景与分析期限", "条目ID", "事项", "研究记录", "状态", "判断类别", "个人自查", "自查记录时间", "依据ID", "依据内容", "条件测算", "单位", "公式与假设", "停工天数输入", "每日贡献毛利输入（万元）", "修复支出输入（万元）", "缺口", "情景角色", "条件差额（当前稿减参考稿）", "对照口径与局限"],
    ...rowsFor(paper, "当前稿"), ...(reference ? rowsFor(reference, "参考稿") : [])];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
