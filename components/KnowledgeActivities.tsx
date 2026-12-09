"use client";

import { useState } from "react";
import { ACTIVITY_KINDS, type ActivityKind, type ResolvedActivity } from "@/lib/knowledge-activities";

export default function KnowledgeActivities({ entries, background }: { entries: ResolvedActivity[]; background?: { title: string; url: string } }) {
  const [kind, setKind] = useState<ActivityKind | "all">("all");
  const [topic, setTopic] = useState("all");
  const [limit, setLimit] = useState(6);
  const topics = [...new Set(entries.map(x => x.topic))];
  const selected = entries.filter(x => (kind === "all" || x.kind === kind) && (topic === "all" || x.topic === topic));
  const reset = () => { setKind("all"); setTopic("all"); setLimit(6); };
  return <div>
    <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">看清讨论的分歧、可参考的观点和能够研究的成果。</p>
    <details className="mt-3 text-xs leading-relaxed text-ink-soft">
      <summary className="min-h-9 cursor-pointer py-2 text-brand-deep">收录原则</summary>
      <p className="max-w-prose">只看实质议题与可核验成果。报告须公开下载全文；观点须有推理和启发；奖项须同届报名、评分规则和获奖结果公开。出席、议程和仪式不单独收录。</p>
    </details>
    <div className="mt-6 flex flex-wrap items-end gap-4 border-y border-line py-4">
      <label className="text-xs text-ink-soft">成果类型<select aria-label="成果类型" value={kind} onChange={e => { setKind(e.target.value as typeof kind); setLimit(6); }} className="ml-3 min-h-11 rounded-md border border-line bg-surface px-3 text-sm text-ink">
        <option value="all">全部成果</option>{Object.entries(ACTIVITY_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label className="text-xs text-ink-soft">议题<select aria-label="活动议题" value={topic} onChange={e => { setTopic(e.target.value); setLimit(6); }} className="ml-3 min-h-11 rounded-md border border-line bg-surface px-3 text-sm text-ink">
        <option value="all">全部议题</option>{topics.map(x => <option key={x} value={x}>{x}</option>)}
      </select></label>
      {(kind !== "all" || topic !== "all") && <button type="button" onClick={reset} className="min-h-11 px-2 text-sm text-brand-deep hover:underline">清除筛选</button>}
    </div>
    <div aria-live="polite" className="mt-3 text-xs text-ink-soft">{selected.length}条精选成果 · 按成果资料日期排列</div>
    <div id="activity-results" className="divide-y divide-line">
      {selected.slice(0, limit).map(item => <article key={item.id} id={`activity-${item.id}`} className="py-7">
        <p className="text-xs leading-relaxed text-brand-deep">{ACTIVITY_KINDS[item.kind]} · {item.topic} · {item.dateKind === "outcome" ? "成果日期 " : "发布 "}<time dateTime={item.date}>{item.date}</time></p>
        <h2 className="mt-2 max-w-3xl text-lg font-semibold leading-relaxed text-ink">{item.title}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">{item.summary}</p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink"><span className="font-medium">值得关注：</span>{item.significance}</p>
        {item.report && <a href={item.report.downloadUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-brand-deep hover:underline">下载报告全文（PDF · {item.report.language}）↗</a>}
        <details className="mt-2 text-sm leading-relaxed text-ink-soft">
          <summary className="min-h-11 cursor-pointer py-2 text-xs font-medium text-brand-deep">查看依据与适用边界</summary>
          <p className="mt-2 text-xs">{item.event} · 活动日期 {item.eventDate}</p>
          {item.discussion && <div className="mt-4 max-w-3xl space-y-3"><p className="font-medium text-ink">{item.discussion.question}</p>{item.discussion.developments.map((x, i) => <p key={i}>{x.statement}<span className="ml-2 text-xs">（{item.sources.find(s => s.id === x.sourceId)?.issuer}）</span></p>)}<p><span className="font-medium text-ink">继续观察：</span>{item.discussion.nextWatch}</p></div>}
          {item.insight && <dl className="mt-4 max-w-3xl space-y-2"><div><dt className="inline font-medium text-ink">观点归属：</dt><dd className="inline">{item.insight.speaker}</dd></div><div><dt className="inline font-medium text-ink">推理：</dt><dd className="inline">{item.insight.reasoning}</dd></div><div><dt className="inline font-medium text-ink">管理启发：</dt><dd className="inline">{item.insight.suggestion}</dd></div></dl>}
          {item.report && <p className="mt-4 max-w-3xl">{item.report.title} · 报告发布 {item.report.publishedOn} · {item.report.context === "launched" ? "活动发布" : "会上讨论的已发布报告"}</p>}
          {item.award && <div className="mt-4 max-w-3xl space-y-2"><p>{item.award.cycle}届 · {item.award.eligibility}</p><p>{item.award.criteria.explanation}</p><p>{item.award.participation}</p>{([['报名渠道', item.award.application.sourceId], ['评分规则', item.award.criteria.sourceId], ['获奖结果', item.award.winners.sourceId]] as const).map(([label, id]) => <a key={label} href={item.sources.find(s => s.id === id)!.url} target="_blank" rel="noreferrer" className="mr-4 inline-flex min-h-11 items-center text-xs text-brand-deep hover:underline">{label} ↗</a>)}</div>}
          <p className="mt-4 max-w-3xl">{item.boundary}</p>
          <ul className="mt-4 space-y-3 text-xs">{item.sources.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center text-brand-deep hover:underline">{source.issuer} · {source.title} ↗</a><p className="max-w-3xl">{source.locator}</p></li>)}</ul>
          <p className="mt-3 text-xs">资料核对 {item.reviewedOn} · 以上“值得关注”及管理启发为编辑分析。</p>
        </details>
      </article>)}
    </div>
    {!selected.length && <div className="py-10 text-sm text-ink-soft"><p>{kind === "award" ? "暂无符合条件的奖项。" : "暂无符合筛选条件的成果。"}</p><button type="button" onClick={reset} className="mt-2 min-h-11 text-brand-deep hover:underline">查看全部成果</button></div>}
    {selected.length > limit && <button type="button" onClick={() => setLimit(limit + 6)} className="mt-6 min-h-11 rounded-md border border-line px-4 text-sm font-medium text-brand-deep">查看更多成果（{selected.length - limit}）</button>}
    {background && <details className="mt-10 border-t border-line pt-4 text-xs text-ink-soft"><summary className="min-h-11 cursor-pointer py-2">历史成果背景</summary><a href={background.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-brand-deep hover:underline">{background.title} ↗</a><p>历史会议文件，供理解后续讨论；不作为近期动态或企业直接适用要求。</p></details>}
  </div>;
}
