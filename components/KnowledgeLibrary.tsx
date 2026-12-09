"use client";

import { useState } from "react";
import { Files, ListTree } from "lucide-react";
import { countryIdForRegion, regionDisplayName } from "@/lib/world-regions";
import type { ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";
import { knowledgeTimeline, selectKnowledgePolicies } from "@/lib/knowledge-browser";
import KnowledgePolicyCard from "./KnowledgePolicyCard";
import KnowledgeTimeline from "./KnowledgeTimeline";
import KnowledgeSystemLibrary from "./KnowledgeSystemLibrary";
import type { KnowledgeSystem } from "@/lib/knowledge-systems";
import type { KnowledgeLearning } from "@/lib/knowledge-learning";

export default function KnowledgeLibrary({ policies, selected, systems = [], learning = [] }: { policies: ResolvedKnowledgePolicy[]; selected: string; systems?: KnowledgeSystem[]; learning?: KnowledgeLearning[] }) {
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState<"files" | "timeline">("files");
  const [limit, setLimit] = useState(6);
  const selectedPolicies = selectKnowledgePolicies(policies, selected, countryIdForRegion(selected));
  const directPolicies = selectedPolicies.filter((item) => regionDisplayName(item.region) === selected);
  const shown = selectedPolicies.filter((item) => filter === "all" || (item.fresh && item.status === filter));
  const timeline = knowledgeTimeline(shown);
  const datedIds = new Set(timeline.map((entry) => entry.policy.id));
  const undated = shown.filter((item) => !datedIds.has(item.id)).length;
  const shownIds = new Set(shown.map((item) => item.id));
  const localSystems = systems.filter((group) => (selected !== "全球" || group.region === "全球")
    && group.sections.some((section) => section.policyIds.some((id) => shownIds.has(id))));

  return <section id="topic-library" className="mt-12 scroll-mt-28 border-t border-line-strong pt-8 sm:mt-16 sm:pt-10" aria-labelledby="topic-library-title">
    <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center md:justify-between">
      <h2 id="topic-library-title" className="knowledge-section-title">
        {selected === "全球" ? "全球资料" : `${selected}资料`}
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="资料显示方式" className="inline-flex gap-1 rounded-lg border border-line bg-surface p-1">
          {([{ id: "files", label: "资料", icon: Files }, { id: "timeline", label: "时间线", icon: ListTree }] as const).map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => { setView(id); setLimit(6); }}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand ${view === id ? "bg-brand-soft text-brand-deep" : "text-ink-soft hover:bg-paper"}`}>
              <Icon size={16} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        <label className="flex max-w-full items-center gap-2 text-xs font-medium text-ink-soft">
          <span className="shrink-0">资料状态</span>
          <select aria-label="资料状态" value={filter} onChange={(event) => { setFilter(event.target.value); setLimit(6); }}
            className="min-h-11 min-w-0 rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand">
            <option value="all">全部核对资料</option>
            <option value="current">现行要求</option>
            <option value="proposed">草案 / 拟议要求</option>
            <option value="adopted_future">已发布 / 待常规适用</option>
            <option value="guidance">指引、框架与官方说明</option>
          </select>
        </label>
      </div>
    </div>
    {selected !== "全球" && !directPolicies.length && selectedPolicies.length > 0 && <p className="mt-4 text-xs leading-relaxed text-ink-soft">以下为地区共同框架；本地要求尚待核对。</p>}
    {!shown.length && <p className="py-8 text-sm leading-relaxed text-ink-soft">{selectedPolicies.length ? "当前筛选下暂无已核对资料。" : "该地区当前要求尚待补充与核对；没有资料不代表没有适用要求。"}</p>}
    {view === "files" && localSystems.length > 0 && shown.length > 0 ? <KnowledgeSystemLibrary key={`${selected}:${filter}`} systems={localSystems} policies={shown} learning={learning} /> : view === "files" ? <>
      <div className="mt-5 grid gap-x-8 lg:grid-cols-2">
        {shown.slice(0, limit).map((item) => <KnowledgePolicyCard key={item.id} item={item} />)}
      </div>
      {shown.length > limit && <button type="button" onClick={() => setLimit(limit + 6)}
        className="mt-6 min-h-11 rounded-md border border-line px-4 text-sm font-semibold text-brand-deep hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">
        查看更多资料（{shown.length - limit}）
      </button>}
    </> : shown.length > 0 && <KnowledgeTimeline key={`${selected}:${filter}`} entries={timeline} undated={undated} />}
  </section>;
}
