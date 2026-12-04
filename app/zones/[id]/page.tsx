import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getZoneById } from "@/lib/zones-store";
import KnowledgeTopicBrowser from "@/components/KnowledgeTopicBrowser";
import { getRegulationsForZone } from "@/lib/regulations";
import { getHomeTitle } from "@/lib/esg-data";
import { getProgressForZone } from "@/lib/event-progress-store";
import { publicationDate } from "@/lib/event-progress";
import { recentKnowledgeReports, resolveKnowledgeEvidence } from "@/lib/knowledge-policy";
import evidence from "@/data/knowledge-policy-evidence.json";
import { normalizeRegion } from "@/lib/world-regions";
import { resolveRegionalInsights } from "@/lib/knowledge-regional-insights";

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
  const insights = resolveRegionalInsights(evidence, zone.id, reference.policies, asOf);
  const matterLinks = new Set(matters.map((matter) => matter.href.split("#")[0]));
  const reports = recentKnowledgeReports(getRegulationsForZone(zone.id, 100), asOf, 100)
    .filter((item) => !matterLinks.has(`/events/${encodeURIComponent(item.id)}`)).slice(0, 12);

  return <div className="mx-auto max-w-7xl">
    <header>
      <Link href="/zones" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-brand-deep">
        <ArrowLeft size={14} aria-hidden="true" />知识专区
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">{zone.name}</h1>
    </header>

    <div className="mt-8"><KnowledgeTopicBrowser regions={(zone.regions || []).map(({ name }) => ({ name }))} zoneId={zone.id} zoneName={zone.name} policies={reference.policies} trends={reference.trends} insights={insights}>

    <section id="topic-changes" className="rounded-xl border border-line bg-surface p-5" aria-labelledby="topic-changes-title">
      <p className="text-xs font-semibold tracking-wide text-brand-deep">02 · 持续跟踪</p>
      <h2 id="topic-changes-title" className="mt-1 text-xl font-semibold tracking-tight text-ink">近期动态 · 全球</h2>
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
    </section>
    </KnowledgeTopicBrowser></div>

  </div>;
}
