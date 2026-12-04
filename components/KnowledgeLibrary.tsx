"use client";

import { useState } from "react";
import { Files, ListTree } from "lucide-react";
import { countryIdForRegion, regionDisplayName } from "@/lib/world-regions";
import { knowledgeStatus, type ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";
import { knowledgeTimeline, selectKnowledgePolicies } from "@/lib/knowledge-browser";
import KnowledgePolicyCard from "./KnowledgePolicyCard";

export default function KnowledgeLibrary({ policies, selected }: { policies: ResolvedKnowledgePolicy[]; selected: string }) {
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState<"files" | "timeline">("files");
  const [limit, setLimit] = useState(6);
  const selectedPolicies = selectKnowledgePolicies(policies, selected, countryIdForRegion(selected));
  const directPolicies = selectedPolicies.filter((item) => regionDisplayName(item.region) === selected);
  const shown = selectedPolicies.filter((item) => filter === "all" || (item.fresh && item.status === filter));
  const timeline = knowledgeTimeline(shown);
  const datedIds = new Set(timeline.map((entry) => entry.policy.id));
  const undated = shown.filter((item) => !datedIds.has(item.id)).length;
  const total = view === "files" ? shown.length : timeline.length;

  return <section id="topic-library" className="scroll-mt-28 border-t border-line-strong pt-10" aria-labelledby="topic-library-title">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold tracking-wide text-brand-deep">04 · 资料库</p><h2 id="topic-library-title" className="mt-1 text-xl font-semibold tracking-tight text-ink">{selected === "全球" ? "全球资料" : `${selected}资料`}</h2><p className="mt-2 text-sm text-ink-soft">{shown.length} 项已核对资料；适用范围与状态以原文为准。</p></div>
      <div role="group" aria-label="资料显示方式" className="inline-flex gap-1 rounded-lg border border-line bg-surface p-1">
        {[{ id: "files", label: "资料", icon: Files }, { id: "timeline", label: "时间线", icon: ListTree }].map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={view === id} onClick={() => { setView(id as "files" | "timeline"); setLimit(6); }} className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand ${view === id ? "bg-brand-soft text-brand-deep" : "text-ink-soft hover:bg-paper"}`}><Icon size={16} aria-hidden="true" />{label}</button>)}
      </div>
    </div>
    <div className="mt-6 grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(15rem,0.45fr)] sm:items-end">
      <p className="text-sm leading-relaxed text-ink-soft">先浏览核心资料，需要时再展开适用范围、演进与原始依据。页面保持自然滚动，不再嵌套长列表。</p>
      <label className="text-xs font-medium text-ink-soft">资料状态<select aria-label="资料状态" value={filter} onChange={(event) => { setFilter(event.target.value); setLimit(6); }} className="mt-2 min-h-11 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand"><option value="all">全部核对资料</option><option value="current">现行要求</option><option value="proposed">草案 / 拟议要求</option><option value="adopted_future">已发布 / 待常规适用</option><option value="guidance">指引、框架与官方说明</option></select></label>
    </div>
    {selected !== "全球" && !directPolicies.length && selectedPolicies.length > 0 && <p className="mt-4 text-xs leading-relaxed text-ink-soft">以下为地区共同框架；本地要求尚待核对。</p>}
    {!total && <p className="py-8 text-sm leading-relaxed text-ink-soft">{selectedPolicies.length ? "当前筛选下暂无已核对资料。" : "该地区当前要求尚待补充与核对；没有资料不代表没有披露义务。"}</p>}
    {view === "files" ? <div className="mt-5 grid gap-x-8 lg:grid-cols-2">{shown.slice(0, limit).map((item) => <KnowledgePolicyCard key={item.id} item={item} />)}</div> : <>
      <ol aria-label="文件变化时间线" className="mt-6 grid gap-x-8 lg:grid-cols-2">{timeline.slice(0, limit).map((entry) => <li key={entry.id} className="border-b border-line py-5 first:pt-0"><p className="text-xs font-semibold text-brand-deep"><time dateTime={entry.date}>{entry.date}</time> · {entry.label} · {entry.policy.region}</p><h3 className="mt-2 text-sm font-semibold text-ink">{entry.policy.title}</h3><p className="mt-2 text-sm leading-relaxed text-ink-soft">{entry.change}</p><p className="mt-2 text-xs text-ink-soft">资料当前标注：{knowledgeStatus(entry.policy)}</p><a href={entry.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-semibold text-brand-deep hover:underline focus-visible:outline-2 focus-visible:outline-brand">阅读该节点官方依据 ↗</a></li>)}</ol>
      {!timeline.length && shown.length > 0 && <p className="py-5 text-sm text-ink-soft">所选资料暂无可核对的发布日期或演进节点，请切换资料显示查看适用范围。</p>}{undated > 0 && <p className="mt-4 text-xs text-ink-soft">另 {undated} 项未注明日期，可在资料显示中查看。</p>}
    </>}
    {total > limit && <button type="button" onClick={() => setLimit(limit + 6)} className="mt-6 min-h-11 rounded-md border border-line px-4 text-sm font-semibold text-brand-deep hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">查看更多{view === "files" ? "资料" : "节点"}（{total - limit}）</button>}
  </section>;
}
