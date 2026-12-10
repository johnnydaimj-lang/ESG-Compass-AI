import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getZoneById } from "@/lib/zones-store";
import KnowledgeTopicBrowser from "@/components/KnowledgeTopicBrowser";
import type { KnowledgeUpdates } from "@/components/KnowledgeRecentUpdates";
import { getRegulationsForZone, knowledgeReportRegion } from "@/lib/regulations";
import { getHomeTitle, getAllContents } from "@/lib/esg-data";
import { getProgressForZone } from "@/lib/event-progress-store";
import { publicationDate } from "@/lib/event-progress";
import { recentKnowledgeReports, resolveKnowledgeEvidence } from "@/lib/knowledge-policy";
import evidence from "@/data/knowledge-policy-evidence.json";
import { normalizeRegion, regionDisplayName } from "@/lib/world-regions";
import { resolveRegionalInsights } from "@/lib/knowledge-regional-insights";
import systemEvidence from "@/data/knowledge-systems.json";
import { resolveKnowledgeSystems } from "@/lib/knowledge-systems";
import learningEvidence from "@/data/knowledge-learning.json";
import { resolveKnowledgeLearning } from "@/lib/knowledge-learning";
import KnowledgeActivities from "@/components/KnowledgeActivities";
import { resolveKnowledgeActivities, activityEventLinks } from "@/lib/knowledge-activities";
import activities from "@/data/knowledge-activities.json";
import activityChecks from "@/data/knowledge-monitor/activity-document-checks.json";

interface Props { params: Promise<{ id: string }> }
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id: rawId } = await params; const zone = getZoneById(decodeURIComponent(rawId));
  return { title: zone ? zone.name : "专区未找到" };
}

export default async function ZoneDetailPage({ params }: Props) {
  const { id: rawId } = await params; const zone = getZoneById(decodeURIComponent(rawId));
  if (!zone) notFound();
  if (zone.id === "esg-events") {
    const asOf = publicationDate(new Date().toISOString());
    const entries = resolveKnowledgeActivities(activities, activityChecks, asOf);
    const background = resolveKnowledgeEvidence(evidence, zone.id, asOf).policies.find(p => p.fresh);
    return <div className="mx-auto max-w-5xl"><header><Link href="/zones" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-ink-soft"><ArrowLeft size={14} aria-hidden="true" />知识专区</Link><h1 className="mt-3 text-2xl font-semibold text-ink">ESG 活动</h1></header><div className="mt-5"><KnowledgeActivities entries={entries} eventLinks={activityEventLinks(entries, getAllContents())} background={background ? { title: background.title, url: background.sourceUrl } : undefined} /></div></div>;
  }
  const matters = getProgressForZone(zone.id);
  const asOf = publicationDate(new Date().toISOString());
  const reference = resolveKnowledgeEvidence(evidence, zone.id, asOf);
  const insights = resolveRegionalInsights(evidence, zone.id, reference.policies, asOf);
  const systems = resolveKnowledgeSystems(systemEvidence, zone.id, reference.policies, asOf);
  const learning = resolveKnowledgeLearning(learningEvidence, zone.id, reference.policies, asOf);
  const matterLinks = new Set(matters.map((matter) => matter.href.split("#")[0]));
  const candidates = getRegulationsForZone(zone.id, 100, "recent-updates")
    .filter((item) => !matterLinks.has(`/events/${encodeURIComponent(item.id)}`))
    .map((item) => ({ ...item, region: knowledgeReportRegion(zone.id, item) }));
  const updateRegions = new Set(["全球", ...matters.map((item) => regionDisplayName(item.region)),
    ...candidates.map((item) => regionDisplayName(item.region))]);
  const updates = Object.fromEntries([...updateRegions].map((region): [string, KnowledgeUpdates] => {
    const matches = (item: { region: string }) => region === "全球" || regionDisplayName(item.region) === region;
    return [region, {
      matters: matters.filter(matches).map((matter) => {
        const latest = matter.entries[0];
        return {
          href: matter.href, title: matter.title, region: normalizeRegion(matter.region),
          date: latest.date, dateLabel: latest.dateLabel, detail: latest.stage,
        };
      }),
      reports: recentKnowledgeReports(candidates.filter(matches), asOf, 12).map((item) => ({
        href: `/events/${encodeURIComponent(item.id)}`, title: getHomeTitle(item), region: normalizeRegion(item.region),
        date: publicationDate(item.publishedAt), detail: item.sourceName,
      })),
    }];
  }));

  return <div className="mx-auto max-w-7xl">
    <header>
      <Link href="/zones" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-brand-deep">
        <ArrowLeft size={14} aria-hidden="true" />知识专区
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">{zone.name}</h1>
    </header>

    <div className="mt-8">
      <KnowledgeTopicBrowser systems={systems} regions={(zone.regions || []).map(({ name }) => ({ name }))}
        zoneId={zone.id} zoneName={zone.name} policies={reference.policies} trends={reference.trends}
        insights={insights} updates={updates} learning={learning} />
    </div>

  </div>;
}
