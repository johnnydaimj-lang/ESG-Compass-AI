"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, RotateCcw } from "lucide-react";
import world from "@svg-maps/world";
import { countryLabel, mapRegionForCountry, normalizeRegion, regionCountryIds } from "@/lib/world-regions";
import { knowledgeStatus, type ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";
import type { ZoneRegion } from "@/lib/zones-data";

interface WorldLocation { id: string; name: string; path: string }
export interface LegacyMilestone { date: string; title: string; summary: string; region?: string }
export interface ContentRegulationLink { region: string; title: string; href: string; sourceName?: string; publishedAt?: string }

export default function WorldMapSection({ regions, zoneName, contentRegulations = [], policies = [] }: {
  regions: ZoneRegion[]; zoneName: string; fallbackMilestones?: LegacyMilestone[];
  contentRegulations?: ContentRegulationLink[]; policies?: ResolvedKnowledgePolicy[];
}) {
  const [selected, setSelected] = useState("全球");
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(4);
  const knownRegions = useMemo(() => [...new Set([...policies.map((item) => item.region), ...regions.map((item) => normalizeRegion(item.name))])], [policies, regions]);
  const countries = world.locations as WorldLocation[];
  const options = [...new Set([...knownRegions, ...countries.map((item) => countryLabel(item.id))])].filter((name) => !["全球", "国际"].includes(name)).sort();
  const covered = new Set(policies.filter((item) => item.fresh).flatMap((item) => item.countryIds));
  const highlight = new Set([...regionCountryIds(selected), ...countries.filter((item) => countryLabel(item.id) === selected).map((item) => item.id)]);
  const selectedCountry = countries.find((item) => countryLabel(item.id) === selected)?.id;
  const directPolicies = policies.filter((item) => selected === "全球" || item.region === selected);
  const selectedPolicies = policies.filter((item) => selected === "全球" || item.region === selected || (selectedCountry && item.countryIds.includes(selectedCountry)));
  const shown = selectedPolicies.filter((item) => filter === "all" || (item.fresh && item.status === filter));
  const documents = regions.filter((item) => selected === "全球" || normalizeRegion(item.name) === selected).flatMap((item) => item.regulations?.flatMap((rule) => rule.documents || []) || []);
  const reports = contentRegulations.filter((item) => selected === "全球" || normalizeRegion(item.region) === selected).slice(0, 12);
  function select(value: string) { setSelected(value); setLimit(4); }

  return <section aria-labelledby="world-requirements-title">
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div><h2 id="world-requirements-title" className="text-lg font-semibold text-ink">全球要求与政策状态</h2><p className="mt-1 text-xs leading-relaxed text-ink-faint">选择地区，区分现行要求、草案和官方指引。地图着色表示有近期核对资料，不表示监管强弱或没有风险。</p></div>
      {selected !== "全球" && <button type="button" onClick={() => select("全球")} className="inline-flex items-center gap-1 text-xs text-brand-deep"><RotateCcw size={12} />查看全球</button>}
    </div>
    <div className="mb-3 overflow-hidden rounded-lg border border-line bg-surface">
      <svg viewBox={world.viewBox} className="h-auto w-full" role="group" aria-label={`${zoneName} 全球资料覆盖地图`}>
        {countries.map((location) => {
          const region = mapRegionForCountry(location.id, knownRegions.filter((name) => regionCountryIds(name).length === 1));
          const active = selected !== "全球" && highlight.has(location.id);
          return <path key={location.id} d={location.path} tabIndex={location.id === countries[0].id ? 0 : -1} role="button" aria-pressed={active}
            aria-label={`${countryLabel(location.id)}：${covered.has(location.id) ? "有已核对资料" : "资料待补充"}`}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(region); }
              if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
                event.preventDefault();
                const paths = Array.from(event.currentTarget.parentElement!.querySelectorAll("path"));
                const next = (paths.indexOf(event.currentTarget) + (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1) + paths.length) % paths.length;
                paths[next].focus();
              }
            }}
            onClick={() => select(region)} className="cursor-pointer transition-colors hover:opacity-70"
            style={{ fill: active ? "var(--color-brand)" : covered.has(location.id) ? "var(--color-brand-soft)" : "var(--color-line)", stroke: "var(--color-surface)", strokeWidth: 0.6 }}>
            <title>{`${countryLabel(location.id)} · ${covered.has(location.id) ? "有已核对资料" : "资料待补充"}`}</title>
          </path>;
        })}
      </svg>
    </div>
    <p className="mb-4 text-[11px] leading-relaxed text-ink-faint">当前为分批建设的议题参考快照，尚未覆盖全球全部要求，也不代表所有地区已接通自动监测。可用下拉框选择地区；地图可用方向键浏览、回车选择。</p>
    <div className="mb-4 grid gap-3 sm:grid-cols-2">
      <label className="text-xs text-ink-soft">国家 / 地区<select aria-label="国家 / 地区" value={selected} onChange={(event) => select(event.target.value)} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"><option>全球</option>{options.map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="text-xs text-ink-soft">资料状态<select aria-label="资料状态" value={filter} onChange={(event) => { setFilter(event.target.value); setLimit(4); }} className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"><option value="all">全部核对资料</option><option value="current">现行要求</option><option value="proposed">草案 / 拟议要求</option><option value="adopted_future">已发布 / 待常规适用</option><option value="guidance">官方解释、指引与公告</option></select></label>
    </div>
    {selected === "欧盟" && <p className="mb-3 text-xs text-ink-faint">欧盟共同制度与成员国补充要求需要分别核对；此选择不代表已覆盖每个成员国。</p>}
    {selected !== "全球" && !directPolicies.length && selectedPolicies.length > 0 && <p className="mb-3 text-xs leading-relaxed text-ink-faint">该地区本地要求尚未完成核对。以下仅展示涉及它的地区共同框架，不代表本国已完成转置或覆盖全部本地要求。</p>}
    <div aria-live="polite"><h3 className="text-sm font-semibold text-ink">{selected} · {shown.length} 项资料</h3>
      {!shown.length && <p className="mt-3 rounded-lg border border-dashed border-line p-4 text-xs leading-relaxed text-ink-soft">{selectedPolicies.length ? "当前筛选下暂无已核对资料。草案及解释文件不会作为现行要求显示。" : "该地区当前要求尚待补充与核对；没有资料不代表没有披露义务。"}</p>}
      <div className="mt-3 space-y-3">{shown.slice(0, limit).map((item) => <article key={item.id} id={`policy-${item.id}`} className="scroll-mt-20 rounded-lg border border-line bg-surface p-4">
        <p className="text-[11px] font-medium text-brand-deep">{item.region} · {knowledgeStatus(item)}</p><h4 className="mt-1 text-sm font-semibold text-ink">{item.title}</h4>
        <p className="mt-2 text-xs leading-relaxed text-ink-soft">{item.fresh ? item.summary : "此资料已到维护期限或适用核对节点，请先查阅原始文件确认当前状态。"}</p>
        <p className="mt-2 text-[11px] text-ink-faint">核对截至 {item.reviewedOn} · {item.documentKind}{item.publishedOn ? ` · 原文发布 ${item.publishedOn}` : " · 原文发布日期未标注"}</p>
        <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-deep hover:underline">阅读发布机构原始页面<ArrowUpRight size={12} /></a>
        {!!item.evolution?.length && <details className="mt-3 text-xs leading-relaxed text-ink-soft"><summary className="cursor-pointer font-semibold text-brand-deep">文件演进 · 已核对 {item.evolution.length} 个节点</summary><p className="mt-2 text-ink-faint">仅列出已核对的文件变化，不代表完整历史；报道、解读和日期到达不会自动生成节点。</p><ol className="mt-3 space-y-3">{item.evolution.map((step) => <li key={step.id} className="border-l-2 border-brand-line pl-3"><p className="font-semibold text-ink"><time dateTime={step.occurredOn}>{step.occurredOn}</time> · {step.stage === "issued" ? "正式修订发布" : "咨询已结束"}</p><p className="mt-1">{step.change}</p><a href={step.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-brand-deep hover:underline">阅读该阶段依据 ↗</a><p className="mt-1 text-[11px] text-ink-faint">核对 {step.reviewedOn} · {step.evidenceLocator}</p></li>)}</ol></details>}
        <details className="mt-3 text-xs leading-relaxed text-ink-soft"><summary className="cursor-pointer font-semibold text-brand-deep">适用范围、时间与核对依据</summary><dl className="mt-3 space-y-2">
          {item.fresh && <><div><dt className="font-semibold text-ink">适用对象</dt><dd>{item.appliesTo}</dd></div><div><dt className="font-semibold text-ink">时间与阶段</dt><dd>{item.timing}</dd></div></>}
          <div><dt className="font-semibold text-ink">边界与待确认事项</dt><dd>{item.limitation}</dd></div>
          <div><dt className="font-semibold text-ink">依据</dt><dd>{item.issuer} · {item.documentVersion}<br />{item.evidenceLocator}</dd></div>
        </dl><p className="mt-2 text-ink-faint">已阅读官方来源，不代表独立法律鉴证或对本企业的适用性判断。</p></details>
      </article>)}</div>
      {shown.length > limit && <button type="button" onClick={() => setLimit(limit + 4)} className="mt-3 text-xs font-semibold text-brand-deep">查看更多资料（{shown.length - limit}）</button>}
    </div>
    {reports.length > 0 && <details className="mt-5 rounded-lg border border-line p-4"><summary className="cursor-pointer text-sm font-semibold text-ink">{selected} · 近期相关报道（{reports.length}）</summary><p className="mt-2 text-xs text-ink-faint">下列为已通过公开门槛的报道，主题匹配不等于法律适用或新增政策进展。具体政策的专家解读在其详情内查看。</p><ul className="mt-3 space-y-3">{reports.map((item) => <li key={item.href}><a href={item.href} className="text-sm text-brand-deep hover:underline">{item.title}</a><p className="mt-1 text-[11px] text-ink-faint">{item.sourceName} · 报道日期 {item.publishedAt?.slice(0, 10)}</p></li>)}</ul></details>}
    {documents.length > 0 && <details className="mt-5 rounded-lg border border-line p-4"><summary className="cursor-pointer text-xs font-semibold text-ink-soft">早期收集的资料链接 · 当前状态待复核</summary><p className="mt-2 text-xs text-ink-faint">旧版阈值、时间表与里程碑尚未逐项重新核对，已不作为现行要求展示。以下仅保留参考入口。</p><ul className="mt-3 space-y-2">{documents.map((doc, index) => <li key={`${doc.sourceUrl}-${index}`}><a href={doc.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-brand-deep hover:underline">{doc.title} ↗</a></li>)}</ul></details>}
  </section>;
}
