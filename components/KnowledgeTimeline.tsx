"use client";

import { useId, useState } from "react";
import type { KnowledgeTimelineEntry } from "@/lib/knowledge-browser";
import { knowledgeStatus } from "@/lib/knowledge-policy";

function timelineTicks(firstYear: number, lastYear: number) {
  if (firstYear === lastYear) {
    return ["01", "04", "07", "10"].map((month) => ({
      date: `${firstYear}-${month}-01`, label: `${Number(month)} 月`,
    }));
  }
  const intervals = Math.min(4, lastYear - firstYear);
  return Array.from({ length: intervals + 1 }, (_, index) => {
    const year = firstYear + Math.round(index * (lastYear - firstYear) / intervals);
    return { date: `${year}-01-01`, label: String(year) };
  });
}

export default function KnowledgeTimeline({ entries, undated }: {
  entries: readonly KnowledgeTimelineEntry[];
  undated: number;
}) {
  const [year, setYear] = useState("all");
  const timelineId = useId();
  const years = [...new Set(entries.map((entry) => entry.date.slice(0, 4)))];
  const matching = year === "all" ? entries : entries.filter((entry) => entry.date.startsWith(year + "-"));
  const dates = [...new Set(matching.map((entry) => entry.date))];
  const lastYear = Number(year === "all" ? years[0] : year);
  const firstYear = Number(year === "all" ? years.at(-1) : year);
  const start = Date.parse(`${firstYear}-01-01`);
  const end = Date.parse(`${lastYear + 1}-01-01`);
  const periodLabel = firstYear === lastYear ? `${firstYear} 年` : `${firstYear}–${lastYear} 年`;
  const position = (date: string) => `${(Date.parse(date) - start) / (end - start) * 100}%`;

  return <div className="mt-6">
    {years.length > 0 && <>
      <section className="rounded-xl border border-line bg-surface px-4 py-4 sm:px-6" aria-labelledby={`${timelineId}-title`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id={`${timelineId}-title`} className="text-base font-semibold text-ink">时间概览</h3>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-soft">
            年份
            <select value={year} aria-controls={`${timelineId}-events`} onChange={(event) => setYear(event.target.value)}
              className="min-h-11 rounded-md border border-line bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand">
              <option value="all">历年</option>
              {years.map((value) => <option key={value} value={value}>{value} 年</option>)}
            </select>
          </label>
        </div>
        <div role="img" aria-label={`${periodLabel}事件分布，${matching.length} 个节点、${dates.length} 个日期`}
          className="relative mx-4 mt-4 h-11">
          <div className="absolute inset-x-0 top-2 h-px bg-line-strong" />
          {timelineTicks(firstYear, lastYear).map(({ date, label }) => (
            <div key={date} className="absolute top-1 text-xs tabular-nums text-ink-soft"
              style={{ left: position(date) }}>
              <div className="h-2 w-px bg-line-strong" />
              <span className="absolute left-0 top-4 -translate-x-1/2 whitespace-nowrap">{label}</span>
            </div>
          ))}
          {dates.map((date) => (
            <span key={date} aria-hidden="true"
              className="absolute top-1 size-2.5 -translate-x-1/2 rounded-full border border-surface bg-brand"
              style={{ left: position(date) }} />
          ))}
        </div>
      </section>
      <div id={`${timelineId}-events`} className="mt-6">
        <h3 className="text-base font-semibold text-ink" role="status">
          {periodLabel} <span className="ml-2 text-xs font-medium text-ink-soft">{matching.length} 个节点 · 最新在前</span>
        </h3>
        <ol aria-label="文件变化时间线" className="mt-3">
          {matching.map((entry) => <li key={entry.id} className="relative ml-1.5 grid gap-x-5 gap-y-2 border-l border-line-strong py-4 pl-5 last:border-l-transparent sm:grid-cols-[6.5rem_minmax(0,1fr)]">
            <span aria-hidden="true" className="absolute -left-[5px] top-5 size-2.5 rounded-full border-2 border-paper bg-brand" />
            <time dateTime={entry.date} className="text-sm font-semibold tabular-nums text-brand-deep">{entry.date}</time>
            <div className="min-w-0 border-b border-line pb-4">
              <p className="text-xs font-medium text-ink-soft">{entry.policy.region} · {entry.label}</p>
              <h4 className="mt-1 text-sm font-semibold text-ink">{entry.policy.title}</h4>
              <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">{entry.change}</p>
              <p className="mt-2 text-xs text-ink-soft">资料当前标注：{knowledgeStatus(entry.policy)}</p>
              <a href={entry.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-10 items-center text-xs font-semibold text-brand-deep hover:underline focus-visible:outline-2 focus-visible:outline-brand">阅读该节点官方依据 ↗</a>
            </div>
          </li>)}
        </ol>
      </div>
    </>}
    {!years.length && undated > 0 && <p className="text-sm text-ink-soft">所选资料暂无可核对的发布日期或演进节点。</p>}
    {undated > 0 && <p className="mt-4 text-xs text-ink-soft">{undated} 项资料暂无时间节点，可在资料视图查看。</p>}
  </div>;
}
