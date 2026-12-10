"use client";

import { useState } from "react";
import { SCENARIO_CATALOG } from "@/lib/climate-lab-model";
import type { ClimateWorkpaper, WorkpaperContext, WorkpaperInput } from "@/lib/climate-workpaper";
import { CLAIM_LABELS, EVIDENCE_KINDS, researchEvidence } from "@/lib/climate-research";

export default function ClimateWorkpaperComparison({ paper, input, context, onStart, onSwap, onRemove }: {
  paper: ClimateWorkpaper; input: WorkpaperInput; context: WorkpaperContext;
  onStart: (scenarioId: string) => void; onSwap: () => void; onRemove: () => void;
}) {
  const [selected, setSelected] = useState("");
  const catalog = SCENARIO_CATALOG[context.family], paths = catalog.scenarios.filter(item => item.id !== context.scenarioId);
  const chosen = paths.find(item => item.id === selected) ?? paths[0], comparison = paper.comparison;
  return <details className="border-t border-line pt-3"><summary className="cursor-pointer text-xs font-semibold text-brand-deep">{comparison ? "查看两稿情景对照" : "对照另一条情景"}</summary>
    <div className="mt-3 space-y-3 text-xs leading-relaxed text-ink-soft">
      {!comparison ? <>
        <p>保留当前稿作为参考。新稿沿用研究范围、业务背景和已填每日贡献毛利；路径相关判断、理由、停工及修复假设另填。</p>
        <label className="block">另一条路径<select className="mt-1 w-full rounded-md border border-line bg-surface p-2" value={chosen.id} onChange={event => setSelected(event.target.value)}>{paths.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <p>{chosen.description}</p>
        <details><summary className="cursor-pointer text-brand-deep">情景原文与适用说明</summary><p className="mt-2">{chosen.officialQuote} · {chosen.application}</p><a href={chosen.sourceUrl} target="_blank" rel="noreferrer" className="underline">{chosen.sourceTitle} · {chosen.sourceSection}</a></details>
        <button type="button" disabled={!input.dependency.trim() && !input.impact.trim()} className="font-semibold text-brand-deep underline disabled:text-ink-faint" onClick={() => onStart(chosen.id)}>保留当前稿，开始另一情景</button>
        {!input.dependency.trim() && !input.impact.trim() && <p>先写一项风险或影响判断，即可保留参考稿。</p>}
      </> : <>
        <p>{comparison.status === "aligned" ? "研究口径一致，判断与依据仍待核验。" : "两稿口径尚未对齐，保留并排阅读，暂不生成金额差额。"}</p>
        <div className="grid gap-3 sm:grid-cols-2">{[
          { label: "参考稿", value: comparison.reference.input, scenario: comparison.reference.scenario, calculation: comparison.referenceCalculation },
          { label: "当前稿", value: input, scenario: comparison.currentScenario, calculation: comparison.currentCalculation },
        ].map(side => <article key={side.label} className="min-w-0 rounded-md bg-paper p-3">
          <h5 className="font-semibold text-ink">{side.label} · {side.scenario.label}</h5><p className="mt-1 text-ink-faint">{side.scenario.version}</p>
          <dl className="mt-2 space-y-2 break-words">{([ ["dependency", "风险识别"], ["impact", "影响判断"], ["response", "应对措施"] ] as const).map(([key, label]) => <div key={key}><dt className="text-ink-faint">{label}</dt><dd className="whitespace-pre-wrap">{side.value[key] || "待补充"}</dd></div>)}</dl>
          <p className="mt-3">单次条件金额：{side.calculation.result ? `${side.calculation.result.total} 人民币万元` : "未生成"}</p>
        </article>)}</div>
        <p role="status">条件差额（当前稿−参考稿）：{comparison.delta === null ? "未生成" : `${comparison.delta} 人民币万元`}</p>
        {[...new Set([...comparison.alignmentIssues, ...comparison.numericIssues])].map(issue => <p key={issue}>{issue}</p>)}
        <p className="text-ink-faint">{comparison.limits}</p>
        <details><summary className="cursor-pointer text-brand-deep">参考稿依据与假设</summary><div className="mt-2 space-y-2 break-words">
          <p>研究范围：{comparison.reference.input.scope || "待补充"}；期限：{comparison.reference.context.horizon}；风险：{comparison.reference.context.risk}；坐标：{comparison.reference.context.latitude}, {comparison.reference.context.longitude}</p>
          <p>情景理由：{comparison.reference.input.rationale || "待补充"}</p>
          <p>情景原文：{comparison.reference.scenario.source} · {comparison.reference.scenario.locator}</p>
          {comparison.referenceChecks.map(check => { const evidence = researchEvidence(comparison.reference.input, check.claim); return <div key={check.claim}><p className="font-semibold">{CLAIM_LABELS[check.claim]} · {EVIDENCE_KINDS[evidence.kind]} · {check.label}</p><p>{evidence.source || "来源待补"} · {evidence.locator || "定位待补"} · {evidence.documentDate || "日期未知"}</p><p className="whitespace-pre-wrap">{comparison.reference.input[({ risk: "riskEvidence", impact: "impactEvidence", response: "responseEvidence" } as const)[check.claim]] || "理由/摘录待补"}</p></div>; })}
          <p>条件假设：{comparison.reference.input.conditional?.basis || "未填写"}。完整数值、依据和缺口随文件导出。</p>
        </div></details>
        <div className="flex flex-wrap gap-4"><button type="button" className="font-semibold text-brand-deep underline" onClick={onSwap}>交换两稿继续编辑</button><button type="button" onClick={onRemove}>移除参考稿（保留当前稿）</button></div>
      </>}
    </div>
  </details>;
}
