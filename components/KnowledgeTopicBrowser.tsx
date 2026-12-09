"use client";

import { useState } from "react";
import WorldMapSection from "./WorldMapSection";
import KnowledgeLibrary from "./KnowledgeLibrary";
import KnowledgeRecentUpdates, { type KnowledgeUpdates } from "./KnowledgeRecentUpdates";
import { countryIdForRegion, normalizeRegion } from "@/lib/world-regions";
import { selectKnowledgePolicies } from "@/lib/knowledge-browser";
import { selectRegionalInsights, type KnowledgeRegionalInsight } from "@/lib/knowledge-regional-insights";
import type { KnowledgeTrend, ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";
import type { KnowledgeSystem } from "@/lib/knowledge-systems";
import { selectKnowledgeLearning, type KnowledgeLearning } from "@/lib/knowledge-learning";
import KnowledgeLearningCases from "./KnowledgeLearningCases";

export default function KnowledgeTopicBrowser({ regions, zoneId, zoneName, policies, trends, insights, updates, systems = [], learning = [] }: {
  regions: { name: string }[]; zoneId: string; zoneName: string;
  policies: ResolvedKnowledgePolicy[]; trends: KnowledgeTrend[]; insights: KnowledgeRegionalInsight[];
  updates?: Record<string, KnowledgeUpdates>;
  systems?: KnowledgeSystem[];
  learning?: KnowledgeLearning[];
}) {
  const [selected, setSelected] = useState("全球");
  const localInsights = selectRegionalInsights(insights, selected);
  const selectedPolicies = selectKnowledgePolicies(policies, selected, countryIdForRegion(selected)).filter((item) => item.fresh);
  const shared = selectedPolicies.filter((item) => normalizeRegion(item.region) !== normalizeRegion(selected));
  const localLearning = selectKnowledgeLearning(learning, selected, countryIdForRegion(selected));
  const heading = selected === "全球" ? `全球${zoneId === "esg-disclosure" ? "ESG信披" : zoneName}观察` : `${selected} · ${zoneId === "esg-disclosure" ? "ESG信披特点" : zoneName + "特点"}`;

  return <div>
    <nav aria-label="议题阅读路径" className="sticky top-[4.25rem] z-20 -mx-2 mb-10 flex gap-1 overflow-x-auto rounded-lg border border-line bg-paper/95 p-1.5 text-sm font-medium shadow-sm backdrop-blur sm:mx-0">
      <a href="#topic-world" className="shrink-0 rounded-md px-3 py-2 text-brand-deep hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">地图与动态</a>
      <a href="#topic-trends" className="shrink-0 rounded-md px-3 py-2 text-brand-deep hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">{selected === "全球" ? "全球观察" : "地区特点"}</a>
      <a href="#topic-library" className="shrink-0 rounded-md px-3 py-2 text-brand-deep hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">资料库</a>
      {localLearning.length > 0 && <a href="#topic-learning" className="shrink-0 rounded-md px-3 py-2 text-brand-deep hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">案例启发</a>}
    </nav>

    <section id="topic-world" className="scroll-mt-28 border-t border-line-strong pt-8" aria-label="地图与近期动态">
      <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1.55fr)_minmax(19rem,0.8fr)]">
        <WorldMapSection regions={regions} zoneName={zoneName} policies={policies} selected={selected} onRegionChange={setSelected} />
        <aside className="min-w-0 xl:sticky xl:top-32">
          <KnowledgeRecentUpdates selected={selected} updates={updates && Object.hasOwn(updates, selected) ? updates[selected] : undefined} />
        </aside>
      </div>
    </section>

    <section id="topic-trends" className="mt-12 scroll-mt-28 border-t border-line-strong pt-8 sm:mt-16 sm:pt-10" aria-labelledby="topic-trends-title" aria-live="polite">
      <h2 id="topic-trends-title" className="knowledge-section-title">{heading}</h2>
      {selected === "全球" ? <>
        <div className="mt-5 grid gap-4 lg:grid-cols-3">{trends.map((trend) => <article key={trend.id} className="rounded-xl border border-line bg-surface p-5"><h3 className="text-[15px] font-semibold leading-relaxed text-ink">{trend.title}</h3><p className="mt-3 text-sm leading-relaxed text-ink-soft">{trend.summary}</p><div className="mt-3 flex flex-wrap gap-3 text-xs text-brand-deep">{trend.evidenceIds.map((id) => { const source = policies.find((item) => item.id === id)!; return <a key={id} href={source.sourceUrl} target="_blank" rel="noreferrer" className="py-1 hover:underline focus-visible:outline-2 focus-visible:outline-brand">{source.region}原始依据 ↗</a>; })}</div></article>)}</div>
        {trends.length ? <p className="mt-3 text-xs text-ink-soft">基于已核对材料的编辑观察。</p> : <p className="mt-3 text-sm text-ink-soft">暂无已核对的全球观察。</p>}
      </> : localInsights.length ? <div key={selected} className="mt-5 divide-y divide-line rounded-xl border border-line bg-surface px-5">{localInsights.map((item) => <details key={item.id} className="py-3"><summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold leading-relaxed text-ink focus-visible:outline-2 focus-visible:outline-brand">{selected === "中国" ? `${item.region} · ` : ""}{item.title}</summary><p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">{item.summary}</p><div className="mt-2 flex flex-wrap gap-3 text-xs font-medium text-brand-deep">{item.evidenceIds.map((id) => { const source = policies.find((policy) => policy.id === id)!; return <a key={id} href={source.sourceUrl} target="_blank" rel="noreferrer" className="py-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand">{source.issuer}原文 ↗</a>; })}</div><p className="mt-2 text-xs text-ink-soft">编辑解读 · 核对 {item.reviewedOn} · 适用边界见对应资料</p></details>)}</div> : <div className="mt-5 rounded-xl border border-line bg-surface p-5 text-sm leading-relaxed text-ink-soft"><p>暂无已核对的{selected}本地特点解读。</p>{shared.length > 0 && selected !== "中国" && <div className="mt-2"><p>可参考以下共同框架，不能代替当地实施要求的核对。</p><div className="mt-2 flex flex-wrap gap-3 text-xs text-brand-deep">{shared.map((source) => <a key={source.id} href={source.sourceUrl} target="_blank" rel="noreferrer" className="py-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand">{source.region}共同框架原文 ↗</a>)}</div></div>}</div>}
    </section>

    <KnowledgeLibrary policies={policies} selected={selected} systems={systems} learning={learning} />
    <KnowledgeLearningCases key={selected} entries={localLearning} />
  </div>;
}
