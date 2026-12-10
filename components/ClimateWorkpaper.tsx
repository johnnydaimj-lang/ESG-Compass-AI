"use client";

import { useEffect, useRef, useState } from "react";
import { buildClimateWorkpaper, EMPTY_WORKPAPER, RESPONSE_STATUS, workpaperCsv, workpaperMarkdown, type WorkpaperContext, type WorkpaperInput } from "@/lib/climate-workpaper";
import { CLAIM_LABELS, EVIDENCE_KINDS, EMPTY_CONDITIONAL, researchEvidence, markPersonalCheck, type ResearchClaim, type ResearchEvidence } from "@/lib/climate-research";
import { comparisonDraft, snapshotResearch, type ResearchSnapshot } from "@/lib/climate-comparison";
import type { ResearchSession } from "@/lib/climate-workpaper-import";
import ClimateWorkpaperImport from "./ClimateWorkpaperImport";
import ClimateWorkpaperComparison from "./ClimateWorkpaperComparison";

type TextField = "entity" | "period" | "scope" | "business" | "rationale" | "dependency" | "impact" | "response" | "riskEvidence" | "impactEvidence" | "responseEvidence";

const fieldClass = "mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-brand";
const buttonClass = "rounded-md bg-brand px-4 py-2 text-xs font-semibold text-surface focus-visible:outline-2 focus-visible:outline-brand";

export default function ClimateWorkpaper({ context }: { context: WorkpaperContext }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<WorkpaperInput>({ ...EMPTY_WORKPAPER });
  const [format, setFormat] = useState("md");
  const [message, setMessage] = useState("");
  const [draftContext, setDraftContext] = useState(context);
  const [reference, setReference] = useState<ResearchSnapshot>();
  const [undoImport, setUndoImport] = useState<(ResearchSession & { step: number; open: boolean }) | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const paper = buildClimateWorkpaper(input, draftContext, new Date(), reference);
  const contextChanged = JSON.stringify(draftContext) !== JSON.stringify(context);
  const hasInput = JSON.stringify(input) !== JSON.stringify(EMPTY_WORKPAPER) || !!reference;
  useEffect(() => {
    if (!hasInput) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasInput]);
  function go(next: number) { setStep(next); setMessage(""); requestAnimationFrame(() => heading.current?.focus()); }
  function edit(key: keyof WorkpaperInput, value: string) {
    setInput((current) => ({ ...current, [key]: value })); setMessage("");
  }
  function evidenceEdit(claim: ResearchClaim, patch: Partial<ResearchEvidence>) {
    setInput(current => ({ ...current, evidenceDetails: { ...current.evidenceDetails, [claim]: { ...researchEvidence(current, claim), ...patch } } }));
  }
  function field(key: TextField, label: string, placeholder = "", multiline = false) {
    return <label className="block text-xs text-ink-soft">{label}{multiline
      ? <textarea rows={3} maxLength={4000} value={input[key]} placeholder={placeholder} onChange={(event) => edit(key, event.target.value)} className={fieldClass} />
      : <input maxLength={1000} value={input[key]} placeholder={placeholder} onChange={(event) => edit(key, event.target.value)} className={fieldClass} />}</label>;
  }
  function download() {
    const body = format === "md" ? workpaperMarkdown(paper) : format === "csv" ? workpaperCsv(paper) : JSON.stringify(paper, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: format === "json" ? "application/json;charset=utf-8" : format === "csv" ? "text/csv;charset=utf-8" : "text/markdown;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `climate-analysis-draft.${format}`;
    anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("已生成研究草稿。个人自查不代表独立核验；修改后请重新导出。");
  }
  return <section className="border-t border-line p-5 sm:p-6" aria-labelledby="workpaper-title">
    <h3 id="workpaper-title" className="text-sm font-semibold text-ink">把分析整理为研究底稿</h3>
    <p className="mt-2 text-xs leading-relaxed text-ink-soft">从当前风险与情景开始，记录经营依赖、可能影响和应对。支持仅定性分析；教学金额与其他企业案例不会自动带入。</p>
    <ClimateWorkpaperImport canUndo={!!undoImport} onLoad={session => {
      setUndoImport(structuredClone({ input, context: draftContext, reference, step, open }));
      setInput(session.input); setDraftContext(session.context); setReference(session.reference); setOpen(true); go(0);
      setMessage("底稿已载入，可继续编辑；两稿的个人自查均已清除，请重新检查。上方模型保持原设置。");
    }} onUndo={() => {
      if (!undoImport) return;
      setInput(undoImport.input); setDraftContext(undoImport.context); setReference(undoImport.reference); setOpen(undoImport.open); go(undoImport.step); setUndoImport(null);
      setMessage("已恢复载入前的填写。");
    }} />
    {!open ? <button type="button" onClick={() => { if (!hasInput) setDraftContext(context); setOpen(true); requestAnimationFrame(() => heading.current?.focus()); }} className={`mt-3 ${buttonClass}`}>开始整理底稿</button> : <div className="mt-4 rounded-lg border border-line p-4">
      <p className="text-xs text-ink-faint">{step + 1} / 3 · {paper.context.family} · {paper.context.scenario} · {draftContext.horizon} · {draftContext.risk}</p>
      <h4 ref={heading} tabIndex={-1} className="mt-2 text-sm font-semibold text-ink focus:outline-none">{["研究范围与分析目的", "记录风险、影响与应对", "预览并导出草稿"][step]}</h4>
      <p className="mt-2 text-xs leading-relaxed text-ink-faint">资料仅在当前页面内存中，刷新或离开可能丢失，请及时导出。底稿保留开始时的风险与情景；上方切换不会自动改写已填写的分析。</p>
      {contextChanged && <div className="mt-3 rounded-md border border-line bg-paper p-3 text-xs leading-relaxed text-ink-soft" role="status"><p>底稿与上方模型的风险、情景或坐标设置不同。本底稿使用这里标注的设置；如需采用上方设置，请检查原有填写是否适用。</p><button type="button" onClick={() => { setDraftContext(context); setMessage("已采用当前设置，原有填写已保留，请逐项检查风险、影响与措施的适用性。草稿仍未复核。"); }} className="mt-2 font-semibold text-brand-deep underline">采用当前风险与情景</button></div>}
      {step === 0 && <div className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">{field("entity", "研究对象", "企业、项目或自定义对象")}{field("period", "研究期间", "例如：2026年1月1日至12月31日")}</div>
        {field("scope", "分析范围与承担主体", "哪些场址、业务或价值链环节？影响由本企业还是供应商承担？", true)}
        <details><summary className="cursor-pointer text-xs font-semibold text-brand-deep">补充业务背景与情景选择理由</summary><div className="mt-3 space-y-3">
          {field("business", "业务与经营依赖背景", "如取水、户外作业、冷却、电力或物流依赖", true)}
          {field("rationale", "为什么选择此情景与分析期限？", "结合资产寿命、经营计划与分析目的说明。单一情景尚不构成完整比较。", true)}
        </div></details>
      </div>}
      {step === 1 && <div className="mt-4 space-y-3">
        {field("dependency", "识别：该风险如何影响企业？", "描述具体资产、人员或经营依赖；没有依据时保留空缺。", true)}
        {field("impact", "评估：可能的经营与财务影响", "描述影响链、方向及待核实之处；不确定时不要填入损失结论。", true)}
        <details><summary className="cursor-pointer text-xs font-semibold text-brand-deep">应对措施与状态</summary><div className="mt-3 space-y-3">
          {field("response", "企业应对措施", "写明措施、覆盖范围及下一步；计划和已实施分别说明。", true)}
          <label className="block text-xs text-ink-soft">措施状态<select value={input.responseStatus} onChange={(event) => edit("responseStatus", event.target.value)} className={fieldClass}>{Object.entries(RESPONSE_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div></details>
        <details><summary className="cursor-pointer text-xs font-semibold text-brand-deep">区分事实、假设与推论，补充依据</summary><div className="mt-3 space-y-3">
          {(Object.keys(CLAIM_LABELS) as ResearchClaim[]).map(claim => { const evidence = researchEvidence(input, claim); return <details key={claim} name="research-evidence" className="border-t border-line pt-3"><summary className="cursor-pointer text-xs font-semibold text-ink">{CLAIM_LABELS[claim]}依据</summary><div className="mt-3 space-y-3">
            <label className="block text-xs text-ink-soft">判断类别<select className={fieldClass} value={evidence.kind} onChange={event => evidenceEdit(claim, { kind: event.target.value as ResearchEvidence["kind"] })}>{Object.entries(EVIDENCE_KINDS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label className="block text-xs text-ink-soft">来源链接或文件名<input className={fieldClass} maxLength={2000} value={evidence.source} onChange={event => evidenceEdit(claim, { source: event.target.value })} /></label>
            <label className="block text-xs text-ink-soft">页码、条款或段落<input className={fieldClass} maxLength={1000} value={evidence.locator} onChange={event => evidenceEdit(claim, { locator: event.target.value })} /></label>
            <label className="block text-xs text-ink-soft">资料日期（未知可留空）<input type="date" className={fieldClass} value={evidence.documentDate} onChange={event => evidenceEdit(claim, { documentDate: event.target.value })} /></label>
            {field(({ risk: "riskEvidence", impact: "impactEvidence", response: "responseEvidence" } as const)[claim], "依据摘录或假设理由", "事实请定位原文；假设与推论请解释理由和局限。", true)}
          </div></details>; })}
        </div></details>
        <details><summary className="cursor-pointer text-xs font-semibold text-brand-deep">可选：单次停工条件测算</summary><div className="mt-3 space-y-3 text-xs text-ink-soft">
          <p>停工天数 × 每日贡献毛利 + 一次性修复支出。金额统一为人民币万元；这是指定条件下的算术，不是气候损失预测。</p>
          <label className="flex items-center gap-2"><input type="checkbox" checked={input.conditional?.enabled ?? false} onChange={event => setInput(current => ({ ...current, conditional: { ...EMPTY_CONDITIONAL, ...current.conditional, enabled: event.target.checked } }))} />启用条件测算</label>
          {input.conditional?.enabled && <>
            {([ ["downtimeDays", "停工天数"], ["dailyMargin", "每日贡献毛利（万元）"], ["repairCost", "一次性修复支出（万元）"], ["basis", "测算依据或假设理由"] ] as const).map(([key, label]) => <label key={key} className="block">{label}<input className={fieldClass} maxLength={key === "basis" ? 4000 : 30} inputMode={key === "basis" ? "text" : "decimal"} value={input.conditional?.[key] ?? ""} onChange={event => setInput(current => ({ ...current, conditional: { ...EMPTY_CONDITIONAL, ...current.conditional, [key]: event.target.value } }))} /></label>)}
            <p role="status">{paper.calculation.result ? `条件测算合计：${paper.calculation.result.total} 人民币万元` : [...paper.calculation.errors, ...paper.calculation.missing.map(label => `待补：${label}`)].join("；")}</p>
            <p className="text-ink-faint">{paper.calculation.limits}</p>
          </>}
        </div></details>
        <p className="text-xs text-ink-faint">可先跳过缺少的资料；导出会保留缺口，所填依据不自动视为已验证。</p>
      </div>}
      {step === 2 && <div className="mt-4 space-y-4">
        <p className="rounded-md bg-brand-soft p-3 text-xs text-ink-soft" role="status">未复核研究草稿 · 已个人自查 {paper.reviewSummary.checked}/3{paper.reviewSummary.changed > 0 ? ` · ${paper.reviewSummary.changed}项需重新自查` : ""}。个人自查仅表示检查过当前填写。</p>
        <dl className="grid gap-2 text-xs text-ink-soft sm:grid-cols-2"><div><dt className="text-ink-faint">研究对象</dt><dd className="break-words">{paper.boundary.entity}</dd></div><div><dt className="text-ink-faint">研究期间</dt><dd className="break-words">{paper.boundary.period}</dd></div></dl>
        {paper.rows.map((row) => <article key={row.id} className="rounded-md bg-paper p-3 text-xs text-ink-soft"><h5 className="font-semibold text-ink">{row.subject}</h5><p className="mt-1 whitespace-pre-wrap break-words">{row.statement}</p><p className="mt-2 text-ink-faint">{row.kind} · {row.review.label} · {row.status}</p>
          {row.review.checkedAt && <p className="mt-1 text-ink-faint">自查记录：{new Date(row.review.checkedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}</p>}
          {row.review.issues.length > 0 && <p className="mt-2">{row.review.issues.join("；")}</p>}
          <button type="button" disabled={row.review.issues.length > 0 || row.review.status === "self_checked"} className="mt-2 font-semibold text-brand-deep disabled:cursor-default disabled:text-ink-faint" onClick={() => { setInput(current => markPersonalCheck(current, draftContext, row.claim)); setMessage("已记录对当前填写的个人自查，不代表独立核验。"); }}>{row.review.status === "self_checked" ? "已记录个人自查" : "我已检查此项填写"}</button>
        </article>)}
        {paper.calculation.status !== "not_requested" && <p className="rounded-md border border-line p-3 text-xs text-ink-soft">{paper.calculation.formula}：{paper.calculation.result ? `${paper.calculation.result.total} ${paper.calculation.unit}` : "未生成数值，请返回补充或关闭条件测算。"}<br />{paper.calculation.limits}</p>}
        <ClimateWorkpaperComparison paper={paper} input={input} context={draftContext} onStart={scenarioId => {
          setReference(snapshotResearch(input, draftContext)); setInput(comparisonDraft(input)); setDraftContext({ ...draftContext, scenarioId }); go(0);
          setMessage("已保留参考稿。请为新路径填写判断、情景理由和条件假设；切换路径不会自动生成金额变化。");
        }} onSwap={() => {
          if (!reference) return;
          const prior = snapshotResearch(input, draftContext);
          setInput(reference.input); setDraftContext(reference.context); setReference(prior); go(1); setMessage("两稿已交换；原当前稿保留为参考稿。");
        }} onRemove={() => { setReference(undefined); setMessage("已移除参考稿，当前填写已保留。"); }} />
        <details open><summary className="cursor-pointer text-xs font-semibold text-brand-deep">待补资料与分析边界（{paper.gaps.length} 项）</summary><ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-soft">{paper.gaps.map((gap) => <li key={gap}>{gap}</li>)}</ul></details>
        <details><summary className="cursor-pointer text-xs font-semibold text-brand-deep">查看完整底稿与依据</summary><pre className="mt-2 max-h-96 overflow-y-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-ink-soft">{workpaperMarkdown(paper)}</pre></details>
        <p className="text-xs leading-relaxed text-ink-faint">{paper.limits}</p>
      </div>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {step > 0 && <button type="button" onClick={() => go(step - 1)} className="text-xs font-semibold text-brand-deep">返回修改</button>}
        {step < 2 ? <button type="button" onClick={() => go(step + 1)} className={buttonClass}>{step === 0 ? "继续识别风险" : "预览草稿"}</button> : <>
          <label className="text-xs text-ink-soft">导出格式<select value={format} onChange={(event) => setFormat(event.target.value)} className={fieldClass}><option value="md">Markdown 文稿</option><option value="csv">CSV 表格</option><option value="json">JSON 依据包</option></select></label>
          <button type="button" onClick={download} className={buttonClass}>下载未复核草稿</button>
        </>}
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-ink-faint">收起（保留填写）</button>
      </div>
      {message && <p className="mt-3 text-xs text-brand-deep" role="status">{message}</p>}
    </div>}
  </section>;
}
