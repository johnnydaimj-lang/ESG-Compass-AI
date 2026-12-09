"use client";

import { useState } from "react";
import type { KnowledgeLearning } from "@/lib/knowledge-learning";
const labels = { warning: "风险与争议", customer: "客户要求", practice: "实践与机遇" };

export default function KnowledgeLearningCases({ entries }: { entries: KnowledgeLearning[] }) {
  const [kind, setKind] = useState("all"), [limit, setLimit] = useState(3);
  if (!entries.length) return null;
  const shown = entries.filter((entry) => kind === "all" || entry.kind === kind);
  return <section id="topic-learning" className="mt-12 scroll-mt-28 border-t border-line-strong pt-8 sm:mt-16 sm:pt-10" aria-labelledby="topic-learning-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="topic-learning-title" className="knowledge-section-title">要求与案例启发</h2>
      <select aria-label="案例类型" value={kind} onChange={(event) => { setKind(event.target.value); setLimit(3); }} className="min-h-11 max-w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand">
        <option value="all">全部案例与实践</option>
        {Object.entries(labels).filter(([key]) => entries.some((entry) => entry.kind === key)).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </div>
    <p className="mt-3 text-sm text-ink-soft">看清适用范围，再把要求转为管理行动。</p>
    <div className="mt-4 divide-y divide-line">{shown.slice(0, limit).map((entry) => <article key={entry.id} id={`learning-${entry.id}`} className="scroll-mt-32 py-5">
      <p className="text-xs text-brand-deep">{labels[entry.kind]} · {entry.stage}</p>
      <h3 className="mt-2 text-[15px] font-semibold leading-relaxed text-ink">{entry.title}</h3>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">{entry.summary}</p>
      <details className="mt-2 text-sm leading-relaxed text-ink-soft">
        <summary className="min-h-10 cursor-pointer py-2 text-xs font-medium text-brand-deep">管理启发与依据</summary>
        <dl className="max-w-prose space-y-3">
          <div><dt className="text-xs font-semibold text-ink">适用范围</dt><dd className="mt-1">{entry.scope}</dd></div>
          <div><dt className="text-xs font-semibold text-ink">可采取的行动</dt><dd className="mt-1">{entry.action}</dd></div>
          <div><dt className="text-xs font-semibold text-ink">判断边界</dt><dd className="mt-1">{entry.boundary}</dd></div>
        </dl>
        <ul className="mt-3 space-y-2">{entry.sources.map((source) => <li key={source.id}><a href={source.href} target="_blank" rel="noreferrer" className="text-xs text-brand-deep hover:underline">{source.issuer} · 原始依据 ↗</a><p className="mt-1 max-w-prose text-xs">{source.locator}</p></li>)}</ul>
        <p className="mt-3 text-xs">{entry.sourceDate ? `依据版本 / 发布 ${entry.sourceDate} · ` : ""}核对 {entry.reviewedOn}</p>
      </details>
    </article>)}</div>
    {shown.length > limit && <button type="button" onClick={() => setLimit(limit + 3)} className="mt-3 min-h-11 rounded-md border border-line px-4 text-sm font-medium text-brand-deep hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">查看更多案例（{shown.length - limit}）</button>}
  </section>;
}
