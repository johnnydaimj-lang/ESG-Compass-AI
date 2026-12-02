"use client";

import { useMemo, useState } from "react";
import { Map, ListTree, Minus, Plus, RotateCcw } from "lucide-react";
import world from "@/data/world-map-asset.json";
import { CHINA_MAP_IDS, countryLabel, mapRegionForCountry, regionCountryIds, regionDisplayName } from "@/lib/world-regions";
import { knowledgeRegionCount, knowledgeStatus, type ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";
import { knowledgeTimeline, selectKnowledgePolicies } from "@/lib/knowledge-browser";
import type { ZoneRegion } from "@/lib/zones-data";
import KnowledgePolicyCard from "./KnowledgePolicyCard";

const countries = world.countryIds.filter((id) => !["hk", "mo", "tw"].includes(id))
  .map((id) => ({ id, name: countryLabel(id), shapes: id === "cn" ? [...CHINA_MAP_IDS] : [id] }));
export default function WorldMapSection({ regions, zoneName, policies = [], selected, onRegionChange }: {
  regions: Pick<ZoneRegion, "name">[]; zoneName: string;
  policies?: ResolvedKnowledgePolicy[];
  selected: string; onRegionChange: (region: string) => void;
}) {
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState<"map" | "timeline">("map");
  const [zoom, setZoom] = useState(1);
  const [limit, setLimit] = useState(3);
  const knownRegions = useMemo(() => [...new Set([...policies.map((item) => regionDisplayName(item.region)), ...regions.map((item) => regionDisplayName(item.name))])], [policies, regions]);
  const singleRegions = knownRegions.filter((name) => regionCountryIds(name).length === 1);
  const options = [...new Set([...knownRegions, ...countries.map((item) => item.name)])]
    .filter((name) => !["全球", "国际", "中国"].includes(name)).sort((a, b) => a.localeCompare(b, "zh-CN"));
  const freshPolicies = policies.filter((item) => item.fresh);
  const covered = new Set(freshPolicies.flatMap((item) => item.countryIds));
  const coveredRegions = knowledgeRegionCount(freshPolicies);
  const highlight = new Set([...regionCountryIds(selected), ...countries.filter((item) => item.name === selected).map((item) => item.id)]);
  const selectedCountry = countries.find((item) => item.name === selected)?.id;
  const selectedPolicies = selectKnowledgePolicies(policies, selected, selectedCountry);
  const directPolicies = selectedPolicies.filter((item) => regionDisplayName(item.region) === selected);
  const shown = selectedPolicies.filter((item) => filter === "all" || (item.fresh && item.status === filter));
  const timeline = knowledgeTimeline(shown);
  const datedIds = new Set(timeline.map((entry) => entry.policy.id));
  const undated = shown.filter((item) => !datedIds.has(item.id)).length;
  const visibleLimit = selected === "全球" ? undefined : limit;
  function select(value: string) { onRegionChange(value); setLimit(3); if (value === "全球") setFilter("all"); }

  return <section aria-labelledby="world-requirements-title">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 id="world-requirements-title" className="text-lg font-semibold text-ink">{selected === "全球" ? "全球资料概览" : "地区要求"}</h2>
      </div>
      <div role="group" aria-label="资料显示方式" className="inline-flex gap-1 rounded-lg border border-line bg-surface p-1">
        {[{ id: "map", label: "地图显示", icon: Map }, { id: "timeline", label: "时间线显示", icon: ListTree }].map(({ id, label, icon: Icon }) =>
          <button key={id} type="button" aria-pressed={view === id} aria-controls="knowledge-view" onClick={() => { setView(id as "map" | "timeline"); setLimit(3); }}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium ${view === id ? "bg-brand-soft text-brand-deep" : "text-ink-soft hover:bg-paper"}`}><Icon size={16} aria-hidden="true" />{label}</button>)}
      </div>
    </div>

    <div className="my-4 grid grid-cols-2 gap-3">
      <label className="text-xs font-medium text-ink-soft">国家 / 地区
        <select aria-label="国家 / 地区" value={selected} onChange={(event) => select(event.target.value)} className="mt-2 min-h-11 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
          <option>全球</option><option>中国</option>
          <optgroup label="其他国家 / 地区">{options.map((name) => <option key={name}>{name}</option>)}</optgroup>
        </select>
      </label>
      <label className="text-xs font-medium text-ink-soft">资料状态
        <select aria-label="资料状态" value={filter} onChange={(event) => { setFilter(event.target.value); setLimit(3); }} className="mt-2 min-h-11 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
          <option value="all">全部核对资料</option><option value="current">现行要求</option><option value="proposed">草案 / 拟议要求</option><option value="adopted_future">已发布 / 待常规适用</option><option value="guidance">指引、框架与官方说明</option>
        </select>
      </label>
    </div>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-soft">
      <p>{coveredRegions ? `已核对 ${coveredRegions} 个国家 / 地区 · ${freshPolicies.length} 项资料` : freshPolicies.length ? `已核对 ${freshPolicies.length} 项全球参考 · 地区要求待补充` : "暂无近期核对资料 · 地区要求待补充"}</p>
      {selected !== "全球" && <button type="button" onClick={() => select("全球")} className="inline-flex min-h-9 items-center gap-1 font-medium text-brand-deep"><RotateCcw size={13} />查看全球</button>}
    </div>
    {selected === "欧盟" && <p className="mb-4 text-xs leading-relaxed text-ink-soft">欧盟共同制度；成员国补充要求须另行核对。</p>}
    {selected !== "全球" && !directPolicies.length && selectedPolicies.length > 0 && <p className="mb-4 text-xs leading-relaxed text-ink-soft">以下为地区共同框架；本地要求尚待核对。</p>}

    <div id="knowledge-view" className={view === "map" ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" : ""}>
      {view === "map" && <div className="min-w-0 lg:sticky lg:top-24">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs text-ink-soft">点选地区</p>
          <div role="group" aria-label="地图缩放" className="flex items-center gap-1">
            <button type="button" aria-label="缩小地图" disabled={zoom === 1} onClick={() => setZoom(Math.max(1, zoom - 0.5))} className="flex h-9 w-9 items-center justify-center rounded border border-line text-ink-soft disabled:opacity-40"><Minus size={15} /></button>
            <span className="w-11 text-center text-xs tabular-nums text-ink-soft">{zoom * 100}%</span>
            <button type="button" aria-label="放大地图" disabled={zoom === 3} onClick={() => setZoom(Math.min(3, zoom + 0.5))} className="flex h-9 w-9 items-center justify-center rounded border border-line text-ink-soft disabled:opacity-40"><Plus size={15} /></button>
          </div>
        </div>
        <div className="max-h-96 overflow-auto rounded-lg border border-line bg-surface" tabIndex={0} role="region" aria-label="可滚动世界地图">
          <svg viewBox={world.viewBox} className="block h-auto" style={{ width: `${zoom * 100}%`, maxWidth: "none" }} role="group" aria-label={`${zoneName} 全球资料覆盖地图`}>
            {countries.map((location) => {
              const region = mapRegionForCountry(location.id, singleRegions);
              const active = selected !== "全球" && location.shapes.some((id) => highlight.has(id));
              const hasEvidence = location.shapes.some((id) => covered.has(id));
              return <g key={location.id} data-map-country={location.id} tabIndex={location.id === countries[0].id ? 0 : -1} role="button" aria-pressed={active}
                aria-label={`${location.name}：${hasEvidence ? "有已核对资料" : "资料待补充"}`}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(region); }
                  if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
                    event.preventDefault();
                    const shapes = Array.from(event.currentTarget.parentElement!.querySelectorAll<SVGGElement>("[data-map-country]"));
                    const direction = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1;
                    shapes[(shapes.indexOf(event.currentTarget) + direction + shapes.length) % shapes.length].focus();
                  }
                }} onClick={() => select(region)} className="cursor-pointer transition-colors hover:opacity-70 focus-visible:outline-2 focus-visible:outline-brand"
                style={{ fill: active ? "var(--color-brand)" : hasEvidence ? "var(--color-brand-line)" : "var(--color-line)", stroke: "var(--color-surface)", strokeWidth: 0.6 }}>
                <title>{`${location.name} · ${hasEvidence ? "有已核对资料" : "资料待补充"}`}</title>
                {location.shapes.map((id) => <use key={id} href={`${world.src}#country-${id}`} />)}
              </g>;
            })}
          </svg>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-soft" aria-label="地图图例">
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />所选地区</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand-line" aria-hidden="true" />有资料</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-line" aria-hidden="true" />待补充</span>
        </div>
      </div>}

      <div aria-live="polite" className={`min-w-0 ${selected === "全球" ? "lg:border-l lg:border-line lg:pl-6" : ""}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <h3 className="text-sm font-semibold text-ink">{selected} · {shown.length} 项资料</h3>
          {selected === "全球" && shown.length > 0 && <span id="knowledge-scroll-hint" className="text-xs text-ink-soft">列表内滚动查看</span>}
        </div>
        {!shown.length && <p className="py-6 text-sm leading-relaxed text-ink-soft">{selectedPolicies.length ? "当前筛选下暂无已核对资料。草案及解释文件不会作为现行要求显示。" : "该地区当前要求尚待补充与核对；没有资料不代表没有披露义务。"}</p>}
        {view === "map" ? <div role={selected === "全球" ? "region" : undefined} aria-label={selected === "全球" ? "全球资料列表" : undefined} aria-describedby={selected === "全球" && shown.length ? "knowledge-scroll-hint" : undefined} tabIndex={selected === "全球" ? 0 : undefined} className={selected === "全球" ? "mt-5 max-h-[32rem] overflow-y-auto overscroll-contain pr-3 scrollbar-thin [scrollbar-gutter:stable]" : "pt-5"}>{shown.slice(0, visibleLimit).map((item) => <KnowledgePolicyCard key={item.id} item={item} />)}</div> : <>
          <ol aria-label="文件变化时间线" tabIndex={selected === "全球" ? 0 : undefined} className={`mt-4 space-y-6 ${selected === "全球" ? "max-h-[32rem] overflow-y-auto overscroll-contain pr-3 scrollbar-thin" : ""}`}>{timeline.slice(0, visibleLimit).map((entry) => <li key={entry.id} className="border-b border-line pb-5">
            <p className="text-xs font-semibold text-brand-deep"><time dateTime={entry.date}>{entry.date}</time> · {entry.label} · {entry.policy.region}</p>
            <h4 className="mt-2 text-sm font-semibold text-ink">{entry.policy.title}</h4>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{entry.change}</p>
            <p className="mt-2 text-xs text-ink-soft">资料当前标注：{knowledgeStatus(entry.policy)}</p>
            <a href={entry.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-semibold text-brand-deep hover:underline">阅读该节点官方依据 ↗</a>
          </li>)}</ol>
          {!timeline.length && shown.length > 0 && <p className="py-4 text-sm text-ink-soft">所选资料暂无可核对的发布日期或演进节点，请切换地图显示查看适用范围。</p>}
          {undated > 0 && <p className="mt-4 text-xs text-ink-soft">另 {undated} 项未注明日期，地图中可查看。</p>}
        </>}
        {selected !== "全球" && (view === "map" ? shown.length : timeline.length) > limit && <button type="button" onClick={() => setLimit(limit + 3)} className="mt-3 min-h-10 text-sm font-semibold text-brand-deep">查看更多{view === "map" ? "资料" : "节点"}（{(view === "map" ? shown.length : timeline.length) - limit}）</button>}
      </div>
    </div>

    <p className="mt-5 text-xs leading-relaxed text-ink-soft">覆盖以已核对资料为准；未列出不代表没有要求。具体适用范围见原文。</p>
  </section>;
}
