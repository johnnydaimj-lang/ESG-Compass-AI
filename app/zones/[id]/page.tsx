import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getZoneById } from "@/lib/zones-store";
import WorldMapSection from "@/components/WorldMapSection";
import { getRegulationsForZone } from "@/lib/regulations";
import { getHomeTitle } from "@/lib/esg-data";
import { getProgressForZone } from "@/lib/event-progress-store";
import { publicationDate } from "@/lib/event-progress";
import { recentKnowledgeReports, resolveKnowledgeEvidence } from "@/lib/knowledge-policy";
import evidence from "@/data/knowledge-policy-evidence.json";
import { normalizeRegion } from "@/lib/world-regions";

interface Props { params: Promise<{ id: string }> }
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id: rawId } = await params; const zone = getZoneById(decodeURIComponent(rawId));
  return { title: zone ? zone.name : "专区未找到" };
}

export default async function ZoneDetailPage({ params }: Props) {
  const { id: rawId } = await params; const zone = getZoneById(decodeURIComponent(rawId));
  if (!zone) notFound();
  const matters = getProgressForZone(zone.id);
  const asOf = publicationDate(new Date().toISOString());
  const reference = resolveKnowledgeEvidence(evidence, zone.id, asOf);
  const matterLinks = new Set(matters.map((matter) => matter.href.split("#")[0]));
  const reports = recentKnowledgeReports(getRegulationsForZone(zone.id, 100), asOf, 100)
    .filter((item) => !matterLinks.has(`/events/${encodeURIComponent(item.id)}`)).slice(0, 12);

  return <div className="mx-auto max-w-5xl space-y-8">
    <header>
      <Link href="/zones" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-brand-deep">
        <ArrowLeft size={14} aria-hidden="true" />知识专区
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">{zone.name}</h1>
      <nav aria-label="议题阅读路径" className="mt-4 flex flex-wrap gap-5 text-sm font-medium text-brand-deep">
        <a href="#topic-world" className="py-2 hover:underline">地区要求</a>
        <a href="#topic-changes" className="py-2 hover:underline">近期动态</a>
        <a href="#topic-trends" className="py-2 hover:underline">趋势观察</a>
      </nav>
    </header>

    <div id="topic-world" className="scroll-mt-24"><WorldMapSection regions={(zone.regions || []).map(({ name }) => ({ name }))} zoneName={zone.name} policies={reference.policies} /></div>

    <section id="topic-changes" className="scroll-mt-24 border-t border-line pt-7" aria-labelledby="topic-changes-title">
      <h2 id="topic-changes-title" className="text-lg font-semibold text-ink">近期动态</h2>
      {matters.length > 0 && <div className="mt-5">
        <h3 className="text-sm font-medium text-ink-soft">事项进展</h3>
        <ul className="mt-2 divide-y divide-line">{matters.slice(0, 3).map((matter) => {
          const latest = matter.entries[0];
          return <li key={matter.id} className="py-4">
            <Link href={matter.href} className="text-sm font-semibold leading-relaxed text-ink hover:text-brand-deep">{matter.title}</Link>
            <p className="mt-1 text-xs text-ink-soft">{normalizeRegion(matter.region)} · {latest.stage} · <time dateTime={latest.date}>{latest.dateLabel} {latest.date}</time></p>
          </li>;
        })}</ul>
        {matters.length > 3 && <details className="mt-2 text-sm">
          <summary className="min-h-10 cursor-pointer py-2 font-medium text-brand-deep">更多进展（{matters.length - 3}）</summary>
          <ul className="mt-2 space-y-3">{matters.slice(3).map((matter) => <li key={matter.id}><Link href={matter.href} className="text-ink-soft hover:text-brand-deep">{matter.title} · {matter.entries[0].stage}</Link></li>)}</ul>
        </details>}
      </div>}
      <h3 className="mt-5 text-sm font-medium text-ink-soft">相关报道 · 近90天</h3>
      <ul className="mt-2 divide-y divide-line">{reports.slice(0, 3).map((item) => <li key={item.id} className="py-4">
        <Link href={`/events/${encodeURIComponent(item.id)}`} className="text-sm font-semibold leading-relaxed text-ink hover:text-brand-deep">{getHomeTitle(item)}</Link>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">{normalizeRegion(item.region)} · {item.sourceName} · <time dateTime={publicationDate(item.publishedAt)}>{publicationDate(item.publishedAt)}</time></p>
      </li>)}</ul>
      {!reports.length && <p className="mt-3 text-sm text-ink-soft">暂无其他近期报道。</p>}
      {reports.length > 3 && <details className="mt-2 text-sm">
        <summary className="min-h-10 cursor-pointer py-2 font-medium text-brand-deep">更多报道（{reports.length - 3}）</summary>
        <ul className="mt-2 space-y-3">{reports.slice(3).map((item) => <li key={item.id}><Link href={`/events/${encodeURIComponent(item.id)}`} className="text-ink-soft hover:text-brand-deep">{getHomeTitle(item)}</Link><p className="mt-1 text-xs text-ink-soft">{item.sourceName} · {publicationDate(item.publishedAt)}</p></li>)}</ul>
      </details>}
      <details className="mt-3 text-xs leading-relaxed text-ink-soft"><summary className="min-h-9 cursor-pointer py-2">动态收录说明</summary><p className="mt-2 max-w-prose">报道通过公开门槛并按报道日期排序，不等同于政策生效或文件新增进展。相同原文、同事项及上方已展示的进展入口去重；专家解读和详细摘要在对应事件详情内查看。暂无报道不代表议题没有变化。</p></details>
    </section>

    <section id="topic-trends" className="scroll-mt-24 border-t border-line pt-7" aria-labelledby="topic-trends-title">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><h2 id="topic-trends-title" className="text-lg font-semibold text-ink">趋势观察</h2><span className="text-xs text-ink-soft">基于已核对样本</span></div>
      {reference.trends.length ? <div className="mt-3 divide-y divide-line">{reference.trends.map((trend) => <details key={trend.id} className="py-3">
        <summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold leading-relaxed text-ink">{trend.title}</summary>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">{trend.summary}</p>
        <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-brand-deep">{trend.evidenceIds.map((id) => { const source = reference.policies.find((item) => item.id === id)!; return <a key={id} href={source.sourceUrl} target="_blank" rel="noreferrer" className="py-2 hover:underline">{source.region}原始依据 ↗</a>; })}</div>
        <p className="mt-2 text-xs text-ink-soft">编辑观察，非全球统计结论。</p>
      </details>)}</div> : <p className="mt-3 text-sm text-ink-soft">暂无已整理的趋势观察。</p>}
    </section>
  </div>;
}
