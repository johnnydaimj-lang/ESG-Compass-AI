"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Map, ListTree, Minus, Plus, RotateCcw } from "lucide-react";
import world from "@/data/world-map-asset.json";
import { CHINA_REGIONS, countryLabel, mapRegionForCountry, normalizeRegion, regionCountryIds } from "@/lib/world-regions";
import { knowledgeStatus, type ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";
import { knowledgeTimeline, selectKnowledgePolicies } from "@/lib/knowledge-browser";
import type { ZoneRegion } from "@/lib/zones-data";
import KnowledgePolicyCard from "./KnowledgePolicyCard";

const countries = world.countryIds.map((id) => ({ id, name: countryLabel(id) }));
export interface LegacyMilestone { date: string; title: string; summary: string; region?: string }
export interface ContentRegulationLink { region: string; title: string; href: string; sourceName?: string; publishedAt?: string }

export default function WorldMapSection({ regions, zoneName, contentRegulations = [], policies = [] }: {
  regions: ZoneRegion[]; zoneName: string; fallbackMilestones?: LegacyMilestone[];
  contentRegulations?: ContentRegulationLink[]; policies?: ResolvedKnowledgePolicy[];
}) {
  const [selected, setSelected] = useState("全球");
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState<"map" | "timeline">("map");
  const [zoom, setZoom] = useState(1);
  const [limit, setLimit] = useState(4);
  const knownRegions = useMemo(() => [...new Set([...policies.map((item) => normalizeRegion(item.region)), ...regions.map((item) => normalizeRegion(item.name))])], [policies, regions]);
  const singleRegions = knownRegions.filter((name) => regionCountryIds(name).length === 1);
  const options = [...new Set([...knownRegions, ...countries.map((item) => item.name)])]
    .filter((name) => !["全球", "国际", ...CHINA_REGIONS].includes(name)).sort();
  const freshPolicies = policies.filter((item) => item.fresh);
  const covered = new Set(freshPolicies.flatMap((item) => item.countryIds));
  const coveredRegions = new Set(freshPolicies.map((item) => normalizeRegion(item.region))).size;
  const highlight = new Set([...regionCountryIds(selected), ...countries.filter((item) => item.name === selected).map((item) => item.id)]);
  const selectedCountry = countries.find((item) => item.name === selected)?.id;
  const selectedPolicies = selectKnowledgePolicies(policies, selected, selectedCountry);
  const directPolicies = selectedPolicies.filter((item) => normalizeRegion(item.region) === selected);
  const shown = selectedPolicies.filter((item) => filter === "all" || (item.fresh && item.status === filter));
  const timeline = knowledgeTimeline(shown);
  const datedIds = new Set(timeline.map((entry) => entry.policy.id));
  const undated = shown.filter((item) => !datedIds.has(item.id)).length;
  const documents = regions.filter((item) => selected === "全球" || normalizeRegion(item.name) === selected)
    .flatMap((item) => item.regulations?.flatMap((rule) => rule.documents || []) || []);
  const reports = contentRegulations.filter((item) => selected === "全球" || normalizeRegion(item.region) === selected).slice(0, 12);
  function select(value: string) { setSelected(value); setLimit(4); }

  return <section aria-labelledby="world-requirements-title">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 id="world-requirements-title" className="text-lg font-semibold text-ink">全球要求与政策状态</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">先选经营地区，再核对适用对象、文件状态与时间。</p>
      </div>
      <div role="group" aria-label="资料显示方式" className="inline-flex gap-1 rounded-lg border border-line bg-surface p-1">
        {[{ id: "map", label: "地图显示", icon: Map }, { id: "timeline", label: "时间线显示", icon: ListTree }].map(({ id, label, icon: Icon }) =>
          <button key={id} type="button" aria-pressed={view === id} aria-controls="knowledge-view" onClick={() => { setView(id as "map" | "timeline"); setLimit(4); }}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium ${view === id ? "bg-brand-soft text-brand-deep" : "text-ink-soft hover:bg-paper"}`}><Icon size={16} aria-hidden="true" />{label}</button>)}
      </div>
    </div>

    <div className="my-5 grid grid-cols-2 gap-3">
      <label className="text-xs font-medium text-ink-soft">国家 / 地区
        <select aria-label="国家 / 地区" value={selected} onChange={(event) => select(event.target.value)} className="mt-2 min-h-11 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
          <option>全球</option><optgroup label="中国相关地区">{CHINA_REGIONS.map((name) => <option key={name}>{name}</option>)}</optgroup>
          <optgroup label="其他国家 / 地区">{options.map((name) => <option key={name}>{name}</option>)}</optgroup>
        </select>
      </label>
      <label className="text-xs font-medium text-ink-soft">资料状态
        <select aria-label="资料状态" value={filter} onChange={(event) => { setFilter(event.target.value); setLimit(4); }} className="mt-2 min-h-11 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
          <option value="all">全部核对资料</option><option value="current">现行要求</option><option value="proposed">草案 / 拟议要求</option><option value="adopted_future">已发布 / 待常规适用</option><option value="guidance">官方解释、指引与公告</option>
        </select>
      </label>
    </div>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-soft">
      <p>已核对 {coveredRegions} 个国家 / 地区 · {freshPolicies.length} 项资料</p>
      {selected !== "全球" && <button type="button" onClick={() => select("全球")} className="inline-flex min-h-9 items-center gap-1 font-medium text-brand-deep"><RotateCcw size={13} />查看全球</button>}
    </div>
    {selected === "欧盟" && <p className="mb-4 text-xs leading-relaxed text-ink-soft">欧盟共同制度与成员国补充要求需要分别核对；此选择不代表已覆盖每个成员国。</p>}
    {selected !== "全球" && !directPolicies.length && selectedPolicies.length > 0 && <p className="mb-4 text-xs leading-relaxed text-ink-soft">该地区本地要求尚未完成核对。以下仅展示涉及它的地区共同框架，不代表本国已完成转置或覆盖全部本地要求。</p>}

    <div id="knowledge-view" className={view === "map" ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" : ""}>
      {view === "map" && <div className="min-w-0 lg:sticky lg:top-24">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs text-ink-soft">点击地图选择地区</p>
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
              const active = selected !== "全球" && highlight.has(location.id);
              return <use key={location.id} href={`${world.src}#country-${location.id}`} tabIndex={location.id === countries[0].id ? 0 : -1} role="button" aria-pressed={active}
                aria-label={`${location.name}：${covered.has(location.id) ? "有已核对资料" : "资料待补充"}`}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(region); }
                  if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
                    event.preventDefault();
                    const shapes = Array.from(event.currentTarget.parentElement!.querySelectorAll("use"));
                    const direction = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1;
                    shapes[(shapes.indexOf(event.currentTarget) + direction + shapes.length) % shapes.length].focus();
                  }
                }} onClick={() => select(region)} className="cursor-pointer transition-colors hover:opacity-70 focus-visible:outline-2 focus-visible:outline-brand"
                style={{ fill: active ? "var(--color-brand)" : covered.has(location.id) ? "var(--color-brand-line)" : "var(--color-line)", stroke: "var(--color-surface)", strokeWidth: 0.6 }}>
                <title>{`${location.name} · ${covered.has(location.id) ? "有已核对资料" : "资料待补充"}`}</title>
              </use>;
            })}
          </svg>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">深色为所选地区，浅绿色为有近期核对资料，灰色为资料待补充；不表示监管强弱。可放大后滚动查看，方向键浏览、回车选择；小范围地区可用下拉框直接选择。</p>
      </div>}

      <div aria-live="polite" className="min-w-0">
        <h3 className="border-b border-line pb-3 text-sm font-semibold text-ink">{selected} · {shown.length} 项资料</h3>
        {!shown.length && <p className="py-6 text-sm leading-relaxed text-ink-soft">{selectedPolicies.length ? "当前筛选下暂无已核对资料。草案及解释文件不会作为现行要求显示。" : "该地区当前要求尚待补充与核对；没有资料不代表没有披露义务。"}</p>}
        {view === "map" ? <div className="pt-5">{shown.slice(0, limit).map((item) => <KnowledgePolicyCard key={item.id} item={item} />)}</div> : <>
          <p className="my-4 text-xs leading-relaxed text-ink-soft">仅按已核对的原文发布与文件演进日期排列。生效日、适用财年和报道日期不会自动生成进展。</p>
          <ol className="space-y-6">{timeline.slice(0, limit).map((entry) => <li key={entry.id} className="border-b border-line pb-5">
            <p className="text-xs font-semibold text-brand-deep"><time dateTime={entry.date}>{entry.date}</time> · {entry.label} · {entry.policy.region}</p>
            <h4 className="mt-2 text-sm font-semibold text-ink">{entry.policy.title}</h4>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{entry.change}</p>
            <p className="mt-2 text-xs text-ink-soft">资料当前标注：{knowledgeStatus(entry.policy)}</p>
            <a href={entry.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-semibold text-brand-deep hover:underline">阅读该节点官方依据 ↗</a>
          </li>)}</ol>
          {!timeline.length && shown.length > 0 && <p className="py-4 text-sm text-ink-soft">所选资料暂无可核对的发布日期或演进节点，请切换地图显示查看适用范围。</p>}
          {undated > 0 && <p className="mt-4 text-xs text-ink-soft">另有 {undated} 项资料未标注可核对日期，仍可在地图显示中查看，不填补推测日期。</p>}
        </>}
        {(view === "map" ? shown.length : timeline.length) > limit && <button type="button" onClick={() => setLimit(limit + 4)} className="mt-3 min-h-10 text-sm font-semibold text-brand-deep">查看更多{view === "map" ? "资料" : "节点"}（{(view === "map" ? shown.length : timeline.length) - limit}）</button>}
      </div>
    </div>

    <p className="mt-6 text-xs leading-relaxed text-ink-soft">当前为分批建设的议题参考快照，尚未覆盖全球全部要求，也不代表所有地区已接通自动监测。覆盖数量按已核对的国家 / 地区计，欧盟共同制度计一项地区覆盖。</p>
    {reports.length > 0 && <details className="mt-5 border-t border-line pt-4"><summary className="cursor-pointer text-sm font-semibold text-ink">{selected} · 近期相关报道（{reports.length}）</summary><p className="mt-2 text-xs leading-relaxed text-ink-soft">报道已通过公开门槛，主题匹配不等于法律适用或新增政策进展。具体政策的专家解读在其详情内查看。</p><ul className="mt-3 space-y-3">{reports.map((item) => <li key={item.href}><Link href={item.href} className="text-sm text-brand-deep hover:underline">{item.title}</Link><p className="mt-1 text-xs text-ink-soft">{normalizeRegion(item.region)} · {item.sourceName} · 报道日期 {item.publishedAt?.slice(0, 10)}</p></li>)}</ul></details>}
    {documents.length > 0 && <details className="mt-5 border-t border-line pt-4"><summary className="cursor-pointer text-xs font-semibold text-ink-soft">早期收集的资料链接 · 当前状态待复核</summary><p className="mt-2 text-xs leading-relaxed text-ink-soft">旧版阈值、时间表与里程碑不作为现行要求展示，以下仅保留参考入口。</p><ul className="mt-3 space-y-2">{documents.map((doc, index) => <li key={`${doc.sourceUrl}-${index}`}><a href={doc.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-brand-deep hover:underline">{doc.title} ↗</a></li>)}</ul></details>}
  </section>;
}
