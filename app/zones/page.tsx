import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { getAllZones } from "@/lib/zones-store";
import { getAllContents } from "@/lib/esg-data";
import { isFeedEligible } from "@/lib/feed-policy";
import { recentCutoffDate, zoneMatches } from "@/lib/zones-data";
import LinkPending from "@/components/LinkPending";
import { knowledgeRegionCount, resolveKnowledgeEvidence } from "@/lib/knowledge-policy";
import { publicationDate } from "@/lib/event-progress";
import evidence from "@/data/knowledge-policy-evidence.json";
import activities from "@/data/knowledge-activities.json";
import activityChecks from "@/data/knowledge-monitor/activity-document-checks.json";
import { resolveKnowledgeActivities } from "@/lib/knowledge-activities";

export const dynamic = "force-dynamic";

export default function ZonesPage() {
  const zones = getAllZones();
  const allContents = getAllContents();
  const cutoff = recentCutoffDate(30);
  const recentContents = allContents.filter((item) => item.publishedAt >= cutoff && isFeedEligible(item));
  const asOf = publicationDate(new Date().toISOString());
  const activityEntries = resolveKnowledgeActivities(activities, activityChecks, asOf);

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">知识专区</h1>
        <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
          面向中国企业出海与跨境经营的合规监管指南：按地区查看监管要求、关键文件、风险来源与执法时间线。
        </p>
      </section>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {zones.map((zone) => {
          const recentEvents = recentContents.filter((item) => zoneMatches(zone, item));
          const verified = resolveKnowledgeEvidence(evidence, zone.id, asOf).policies.filter((item) => item.fresh);
          const regionCount = knowledgeRegionCount(verified);
          return (
            <Link key={zone.id} href={`/zones/${zone.id}`}
              className="group relative flex flex-col rounded-lg border border-line bg-surface p-6 transition-all hover:-translate-y-0.5 hover:border-brand-line hover:shadow-md">
              <LinkPending />
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink group-hover:text-brand-deep">{zone.name}</h2>
                <ArrowRight size={16} className="text-ink-faint transition-colors group-hover:text-brand-deep" />
              </div>
              <p className="mb-4 flex-1 text-[13px] leading-relaxed text-ink-soft">{zone.id === "esg-events" ? "关注讨论中的实质分歧、有建设性的观点、可下载报告及规则透明的奖项。" : zone.description}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                {zone.id === "esg-events" ? <span className="rounded bg-brand-soft px-2 py-1 text-brand-deep">{activityEntries.length}条精选成果 · {activityEntries.filter(x => x.kind === "report").length}份公开报告</span> : <>
                <span className="rounded bg-paper px-2 py-1">近 30 天 {recentEvents.length} 条相关事件</span>
                {verified.length > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded bg-brand-soft px-2 py-1 text-brand-deep">
                    <BookOpen size={11} />{regionCount ? `已核对 ${regionCount} 地区 · ${verified.length} 项资料` : `已核对 ${verified.length} 项全球参考`}
                  </span>
                ) : <span>地区要求待核对</span>}</>}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
