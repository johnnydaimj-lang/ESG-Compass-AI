import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getZoneById } from "@/lib/zones-store";
import WorldMapSection from "@/components/WorldMapSection";
import { getRegulationsForZone } from "@/lib/regulations";
import { getHomeTitle, getHomeSummary } from "@/lib/esg-data";
import { getProgressForZone } from "@/lib/event-progress-store";
import { publicationDate } from "@/lib/event-progress";
import { recentKnowledgeReports, resolveKnowledgeEvidence } from "@/lib/knowledge-policy";
import evidence from "@/data/knowledge-policy-evidence.json";
import { normalizeRegion } from "@/lib/world-regions";

interface Props { params: Promise<{ id: string }> }
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id: rawId } = await params; const id = decodeURIComponent(rawId); const zone = getZoneById(id);
  return { title: zone ? zone.name : "专区未找到" }
}

export default async function ZoneDetailPage({ params }: Props) {
  const { id: rawId } = await params; const id = decodeURIComponent(rawId); const zone = getZoneById(id);
  if (!zone) notFound();
  const matters = getProgressForZone(zone.id);
  const asOf = publicationDate(new Date().toISOString());
  const reference = resolveKnowledgeEvidence(evidence, zone.id, asOf);
  const regionalReports = recentKnowledgeReports(getRegulationsForZone(zone.id, 100), asOf, 100);
  const reports = regionalReports.slice(0, 12).map((item) => ({ ...item, region: normalizeRegion(item.region) }));
  const contentRegulations = regionalReports.map((c) => ({
    region: c.region,
    title: getHomeTitle(c),
    href: `/events/${encodeURIComponent(c.id)}`,
    sourceName: c.sourceName,
    publishedAt: publicationDate(c.publishedAt),
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-8 sm:space-y-10">
      <header>
      <Link href="/zones" className="inline-flex items-center gap-1.5 text-[13px] text-ink-soft transition-colors hover:text-brand-deep">
        <ArrowLeft size={14} />知识专区
      </Link>

      <div className="mt-5">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight text-ink">{zone.name}</h1>
        <p className="max-w-2xl text-[14px] leading-relaxed text-ink-soft">按经营地区查看已核对要求，用时间线追踪文件变化，再了解议题趋势与相关报道。</p>
        <nav aria-label="议题阅读路径" className="mt-4 flex flex-wrap gap-4 text-sm font-semibold text-brand-deep"><a href="#topic-world" className="hover:underline">全球要求</a><a href="#topic-trends" className="hover:underline">议题趋势</a><a href="#topic-changes" className="hover:underline">近期变化</a></nav>
      </div>
      </header>

      <div id="topic-world" className="scroll-mt-24"><WorldMapSection regions={(zone.regions || []).map(({ name }) => ({ name }))} zoneName={zone.name} contentRegulations={contentRegulations} policies={reference.policies} /></div>

      <section id="topic-trends" className="scroll-mt-24 border-t border-line pt-8" aria-labelledby="topic-trends-title">
        <h2 id="topic-trends-title" className="text-lg font-semibold text-ink">议题趋势 · 从已核对样本看变化</h2>
        {reference.trends.length ? <><p className="mt-2 text-xs leading-relaxed text-ink-faint">以下为基于列明官方材料的编辑观察，覆盖有限，不是全球统计结论。点击依据可继续阅读原始文件。</p><div className="mt-4 grid gap-3 sm:grid-cols-2">{reference.trends.map((trend) => <article key={trend.id} className="rounded-lg border border-line bg-surface p-4"><h3 className="text-sm font-semibold text-ink">{trend.title}</h3><p className="mt-2 text-xs leading-relaxed text-ink-soft">{trend.summary}</p><div className="mt-3 flex flex-wrap gap-3 text-xs text-brand-deep">{trend.evidenceIds.map((id) => { const source = reference.policies.find((item) => item.id === id)!; return <a key={id} href={source.sourceUrl} target="_blank" rel="noreferrer" className="hover:underline">{source.region}官方依据 ↗</a>; })}</div></article>)}</div></> : <p className="mt-3 text-xs leading-relaxed text-ink-soft">趋势综述尚待证据整理；先查看近期报道和地区资料，不根据报道数量自动推断趋势。</p>}
      </section>

      <section id="topic-changes" className="scroll-mt-24 border-t border-line pt-8" aria-labelledby="topic-changes-title">
        <h2 id="topic-changes-title" className="text-lg font-semibold text-ink">近期变化与跟踪</h2>
        {matters.length > 0 && <div className="mt-4"><h3 id="matter-updates-title" className="mb-3 text-sm font-semibold text-ink">已整理事项进展</h3>
        <div className="divide-y divide-line rounded-lg border border-line bg-surface px-5">
          {matters.slice(0, 5).map((matter) => {
            const latest = matter.entries[0];
            return <Link key={matter.id} href={matter.href} className="block py-4 hover:text-brand-deep">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint">
                <span>{normalizeRegion(matter.region)}</span><span className="font-medium text-brand-deep">{latest.stage}</span>
                <time dateTime={latest.date}>{latest.dateLabel} {latest.date}</time>
              </div>
              <h3 className="text-[14px] font-medium">{matter.title}</h3>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">{latest.change}</p>
              <span className="mt-2 inline-block text-[12px] font-medium text-brand-deep">查看事项与进展 →</span>
              {matter.policy?.insights.some((item) => item.contentId !== latest.contentId) && <span className="ml-3 text-xs text-ink-faint">详情内含关联解读</span>}
            </Link>;
          })}
        </div>
        {matters.length > 5 && <details className="mt-3">
          <summary className="cursor-pointer text-[12px] text-brand-deep">更多事项 · {matters.length - 5}</summary>
          <ul className="mt-2 space-y-2">{matters.slice(5).map((matter) => <li key={matter.id}><Link href={matter.href} className="text-[13px] text-brand-deep hover:underline">{matter.title} · {matter.entries[0].stage}</Link></li>)}</ul>
        </details>}
        </div>}
        <h3 className="mt-5 text-sm font-semibold text-ink">近90天相关报道</h3>
        <p className="mt-2 text-xs leading-relaxed text-ink-faint">按报道日期排列，合并同原文及同事项的重复记录；报道不自动代表政策生效或新增进展。专家解读在对应政策详情中呈现。</p>
        <div className="mt-3 divide-y divide-line">{reports.slice(0, 6).map((item) => <article key={item.id} className="py-4"><p className="text-[11px] text-ink-faint">{item.region} · {item.sourceName} · 报道日期 {publicationDate(item.publishedAt)}</p><h4 className="mt-1 text-sm font-semibold text-ink"><Link href={`/events/${encodeURIComponent(item.id)}`} className="hover:text-brand-deep">{getHomeTitle(item)}</Link></h4><p className="mt-2 text-xs leading-relaxed text-ink-soft">{getHomeSummary(item)}</p></article>)}</div>
        {!reports.length && <p className="mt-3 text-xs text-ink-faint">暂无满足公开门槛的近期报道，不代表该议题没有变化。</p>}
        {reports.length > 6 && <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-brand-deep">更多近期报道</summary><ul className="mt-3 space-y-2">{reports.slice(6).map((item) => <li key={item.id}><Link href={`/events/${encodeURIComponent(item.id)}`} className="text-sm text-brand-deep hover:underline">{getHomeTitle(item)}</Link></li>)}</ul></details>}
      </section>
    </div>
  );
}
