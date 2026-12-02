"use client";

import { useState, type ReactNode } from "react";
import WorldMapSection from "./WorldMapSection";
import { countryIdForRegion, normalizeRegion } from "@/lib/world-regions";
import { selectKnowledgePolicies } from "@/lib/knowledge-browser";
import { selectRegionalInsights, type KnowledgeRegionalInsight } from "@/lib/knowledge-regional-insights";
import type { KnowledgeTrend, ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";

export default function KnowledgeTopicBrowser({ regions, zoneId, zoneName, policies, trends, insights, children }: {
  regions: { name: string }[]; zoneId: string; zoneName: string;
  policies: ResolvedKnowledgePolicy[]; trends: KnowledgeTrend[]; insights: KnowledgeRegionalInsight[];
  children?: ReactNode;
}) {
  const [selected, setSelected] = useState("全球");
  const localInsights = selectRegionalInsights(insights, selected);
  const selectedPolicies = selectKnowledgePolicies(policies, selected, countryIdForRegion(selected)).filter((item) => item.fresh);
  const shared = selectedPolicies.filter((item) => normalizeRegion(item.region) !== normalizeRegion(selected));
  const heading = selected === "全球" ? `全球${zoneId === "esg-disclosure" ? "ESG信披" : zoneName}观察` : `${selected} · ${zoneId === "esg-disclosure" ? "ESG信披特点" : zoneName + "特点"}`;

  return <div className="space-y-8">
    <nav aria-label="议题阅读路径" className="flex flex-wrap gap-5 text-sm font-medium text-brand-deep">
      <a href="#topic-world" className="py-2 hover:underline">地区要求</a>
      <a href="#topic-trends" className="py-2 hover:underline">{selected === "全球" ? "全球解读" : "地区解读"}</a>
      {selected === "全球" && <a href="#topic-changes" className="py-2 hover:underline">近期动态</a>}
    </nav>
    <div id="topic-world" className="scroll-mt-24"><WorldMapSection regions={regions} zoneName={zoneName} policies={policies} selected={selected} onRegionChange={setSelected} /></div>
    <section id="topic-trends" className="scroll-mt-24 border-t border-line pt-7" aria-labelledby="topic-trends-title" aria-live="polite">
      <h2 id="topic-trends-title" className="text-lg font-semibold text-ink">{heading}</h2>
      {selected === "全球" ? <>
          <div className="mt-2 divide-y divide-line">{trends.map((trend) => <article key={trend.id} className="py-4">
            <h3 className="text-[15px] font-semibold text-ink">{trend.title}</h3>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">{trend.summary}</p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-brand-deep">{trend.evidenceIds.map((id) => { const source = policies.find((item) => item.id === id)!; return <a key={id} href={source.sourceUrl} target="_blank" rel="noreferrer" className="py-2 hover:underline">{source.region}原始依据 ↗</a>; })}</div>
          </article>)}</div>
          {trends.length ? <p className="mt-2 text-xs text-ink-soft">基于已核对材料的编辑观察。</p> : <p className="mt-3 text-sm text-ink-soft">暂无已核对的全球观察。</p>}
      </> : localInsights.length ? <div key={selected} className="mt-3 divide-y divide-line">{localInsights.map((item) => <details key={item.id} className="py-3">
        <summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold leading-relaxed text-ink">{selected === "中国" ? `${item.region} · ` : ""}{item.title}</summary>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">{item.summary}</p>
        <div className="mt-2 flex flex-wrap gap-3 text-xs font-medium text-brand-deep">{item.evidenceIds.map((id) => { const source = policies.find((policy) => policy.id === id)!; return <a key={id} href={source.sourceUrl} target="_blank" rel="noreferrer" className="py-2 hover:underline">{source.issuer}原文 ↗</a>; })}</div>
        <p className="mt-2 text-xs text-ink-soft">编辑解读 · 核对 {item.reviewedOn} · 适用边界见对应资料</p>
      </details>)}</div> : <div className="mt-3 text-sm leading-relaxed text-ink-soft">
        <p>暂无已核对的{selected}本地特点解读。</p>
        {shared.length > 0 && selected !== "中国" && <div className="mt-2">
          <p>可参考以下共同框架，不能代替当地实施要求的核对。</p>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-brand-deep">{shared.map((source) => <a key={source.id} href={source.sourceUrl} target="_blank" rel="noreferrer" className="py-2 hover:underline">{source.region}共同框架原文 ↗</a>)}</div>
        </div>}
      </div>}
    </section>
    {selected === "全球" && children}
  </div>;
}
