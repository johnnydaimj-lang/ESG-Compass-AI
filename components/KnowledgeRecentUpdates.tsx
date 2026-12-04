"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";

export interface KnowledgeUpdate {
  href: string;
  title: string;
  region: string;
  date: string;
  detail: string;
  dateLabel?: string;
}

export interface KnowledgeUpdates {
  matters: KnowledgeUpdate[];
  reports: KnowledgeUpdate[];
}

function UpdateList({ items }: { items: KnowledgeUpdate[] }) {
  return <ul className="divide-y divide-line">
    {items.map((item) => <li key={item.href} className="py-3.5">
      <Link href={item.href} className="rounded-sm text-sm font-semibold leading-relaxed text-ink hover:text-brand-deep focus-visible:outline-2 focus-visible:outline-brand">
        {item.title}
      </Link>
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">
        {item.region} · {item.detail} · <time dateTime={item.date}>{item.dateLabel ? `${item.dateLabel} ` : ""}{item.date}</time>
      </p>
    </li>)}
  </ul>;
}

function UpdateGroup({ label, title, selected, items }: {
  label: string; title: string; selected: string; items: KnowledgeUpdate[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <section className="mt-4">
    <h3 className="text-sm font-medium text-ink-soft">{title}</h3>
    <UpdateList items={items.slice(0, 3)} />
    {items.length > 3 && <>
      <button type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}
        className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-brand-deep hover:underline focus-visible:outline-2 focus-visible:outline-brand">
        更多{label}（{items.length - 3}）<ArrowRight size={14} aria-hidden="true" />
      </button>
      <dialog ref={dialog} aria-label={`${selected} · ${title}`}
        className="knowledge-updates-dialog fixed inset-x-0 bottom-0 top-auto m-0 max-h-none w-full max-w-none overflow-hidden rounded-t-xl border border-line bg-surface text-ink shadow-xl backdrop:bg-black/40 sm:bottom-0 sm:left-auto sm:right-0 sm:top-0 sm:h-dvh sm:max-w-lg sm:rounded-none"
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <div className="flex max-h-[85dvh] flex-col sm:h-full sm:max-h-none">
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-ink-soft">{selected} · 共 {items.length} 条</p>
            </div>
            <button type="button" autoFocus aria-label="关闭面板" onClick={() => dialog.current?.close()}
              className="grid size-11 shrink-0 place-items-center rounded-md text-ink-soft hover:bg-paper focus-visible:outline-2 focus-visible:outline-brand">
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-4 sm:px-6">
            <UpdateList items={items} />
          </div>
        </div>
      </dialog>
    </>}
  </section>;
}

export default function KnowledgeRecentUpdates({ selected, updates }: {
  selected: string; updates?: KnowledgeUpdates;
}) {
  const { matters = [], reports = [] } = updates ?? {};
  const hasUpdates = matters.length > 0 || reports.length > 0;
  return <section id="topic-changes" className="rounded-xl border border-line bg-surface p-5" aria-labelledby="topic-changes-title">
    <h2 id="topic-changes-title" className="text-xl font-semibold tracking-tight text-ink">
      近期动态 · {selected}
    </h2>
    <p role="status" className={hasUpdates ? "sr-only" : "mt-3 text-sm leading-relaxed text-ink-soft"}>
      {hasUpdates ? `${selected}有 ${matters.length} 项进展、${reports.length} 条近期报道。` : `暂无${selected}的事项进展或近 90 天相关报道。`}
    </p>
    {matters.length > 0 && <UpdateGroup key={`matters-${selected}`} label="进展" title="事项进展" selected={selected} items={matters} />}
    {reports.length > 0 && <UpdateGroup key={`reports-${selected}`} label="报道" title="相关报道 · 近90天" selected={selected} items={reports} />}
  </section>;
}
