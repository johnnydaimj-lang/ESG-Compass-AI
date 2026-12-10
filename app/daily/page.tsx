import Link from "next/link";
import { ArrowUpRight, Flame, Newspaper, Star } from "lucide-react";
import { readDaily } from "@/lib/publication-store";
import { dailyReadingSections, publicationDay } from "@/lib/pipeline/daily";
import type { DailyReportItem } from "@/lib/contracts/pipeline";

export const dynamic = "force-dynamic";

export default function DailyPage() {
  const report = readDaily();

  if (!report) {
    return (
      <div className="rounded-lg border border-dashed border-line-strong bg-surface px-6 py-12 text-center text-[13px] text-ink-faint">
        日报正在准备中，先到<Link href="/" className="text-brand-deep underline">快讯</Link>查看最新事件。
      </div>
    );
  }

  const sections = dailyReadingSections(report);
  const count = report.highlights.length + sections.reduce((n, section) => n + section.items.length, 0) + report.stories.length;
  const isLatestDay = report.date === publicationDay(new Date().toISOString());
  const [lead, ...otherHighlights] = report.highlights;

  function FocusItem({ item, first = false }: { item: DailyReportItem; first?: boolean }) {
    return (
      <div className={first ? "border-l-2 border-brand-line pl-4" : "border-t border-line pt-5"}>
        <p className="text-[11px] text-ink-faint">{item.contentType} · {item.sourceName}{item.region && ` · ${item.region}`}</p>
        <h3 className={`mt-2 font-semibold leading-relaxed text-ink ${first ? "text-xl" : "text-base"}`}>
          <Link href={`/events/${item.id}`} className="hover:text-brand-deep">{item.title}</Link>
        </h3>
        {(item.lead || item.summary) && <p className="mt-2 text-[13px] leading-7 text-ink-soft">{item.lead || item.summary}</p>}
        {item.recommendReason && <p className="mt-2 text-[12px] leading-6 text-ink-soft"><span className="font-medium text-brand-deep">关注理由：</span>{item.recommendReason}</p>}
        <Link href={`/events/${item.id}`} className="mt-2 inline-flex items-center gap-1 text-[12px] text-brand-deep">了解事件<ArrowUpRight size={12} /></Link>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl space-y-10">
      <header className="border-b border-line pb-6">
        <div className="flex items-center gap-2 text-[12px] text-ink-faint">
          <Newspaper size={14} />
          <span>ESG 日报</span>
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">全球 ESG 每日速览</h1>
        <p className="mt-2 text-[12px] text-ink-soft"><time>{report.date}</time> · {count} 件事件</p>
        {!isLatestDay && <p className="mt-2 text-[12px] text-ink-faint">最近一期 · 最新动态可查看<Link href="/" className="ml-1 text-brand-deep underline">快讯</Link></p>}
      </header>

      {report.highlights.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
            <Star size={13} className="text-warn" />本期重点
          </h2>
          <div className="space-y-5">
            {lead && <FocusItem item={lead} first />}
            {otherHighlights.map(item => <FocusItem key={item.id} item={item} />)}
          </div>
        </section>
      )}

      {count === 0 && <p className="text-[13px] text-ink-soft">本期暂无可展示的事件，可前往<Link href="/" className="text-brand-deep underline">快讯</Link>继续浏览。</p>}
      {sections.length > 0 && <section aria-label="分类简讯" className="space-y-6 border-t border-line pt-6">
        <h2 className="text-[13px] font-semibold text-ink">分类简讯</h2>
      {sections.map((section) => (
        <section key={section.label}>
          <h3 className="mb-2 text-[12px] font-medium text-ink-soft">{section.label}</h3>
          <div className="divide-y divide-line/60 rounded-lg border border-line bg-surface">
            {section.items.map((item) => (
              <Link key={item.id} href={`/events/${item.id}`} className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-brand-soft/30">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] leading-snug font-medium text-ink group-hover:text-brand-deep">{item.title}</p>
                  <p className="mt-1 text-[11px] text-ink-faint">{item.sourceName}{item.region && ` · ${item.region}`}</p>
                </div>
                <ArrowUpRight size={12} className="mt-1 shrink-0 text-ink-faint" />
              </Link>
            ))}
          </div>
        </section>
      ))}
      </section>}

      {report.stories.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
            <Flame size={13} className="text-risk" />跨来源热点故事
          </h2>
          <div className="space-y-2">
            {report.stories.map((story) => (
              <div key={story.id} className="rounded-lg border border-line bg-surface px-4 py-3">
                <div className="flex items-center gap-2 text-[11px] text-ink-faint">
                  <span className="rounded bg-risk-soft px-1.5 py-0.5 text-risk">{story.sourceName}</span>
                  <span className="font-mono">{story.publishedAt.slice(0, 10)}</span>
                </div>
                <p className="mt-1.5 text-[14px] font-medium leading-snug text-ink"><Link href={`/events/${story.eventId}`} className="hover:text-brand-deep">{story.title}</Link></p>
                {story.summary && <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{story.summary}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      <footer className="flex items-center gap-1.5 text-[11px] text-ink-faint">
        <ArrowUpRight size={11} />
        生成于 {new Date(report.generatedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
      </footer>
    </article>
  );
}
