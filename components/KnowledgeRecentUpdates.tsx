"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, X } from "lucide-react";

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
  const id = useId();
  const group = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const placePanel = useCallback(() => {
    if (!group.current || !trigger.current || !panel.current) return;
    const anchor = trigger.current.getBoundingClientRect();
    const column = group.current.getBoundingClientRect();
    const viewport = document.documentElement.clientHeight;
    const topBoundary = 120;
    const bottomBoundary = viewport - (window.matchMedia("(width < 40rem)").matches ? 76 : 16);
    const below = bottomBoundary - anchor.bottom - 6;
    const above = anchor.top - topBoundary - 6;
    if (anchor.bottom < topBoundary || anchor.top > bottomBoundary) {
      panel.current.hidePopover();
      return;
    }
    const opensUp = below < 260 && above > below;
    Object.assign(panel.current.style, {
      left: `${column.left}px`,
      width: `${column.width}px`,
      top: opensUp ? "auto" : `${anchor.bottom + 6}px`,
      bottom: opensUp ? `${viewport - anchor.top + 6}px` : "auto",
      maxHeight: `${Math.min(390, Math.max(110, opensUp ? above : below))}px`,
    });
    panel.current.dataset.side = opensUp ? "above" : "below";
  }, []);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", placePanel, { passive: true });
    window.addEventListener("resize", placePanel);
    return () => {
      window.removeEventListener("scroll", placePanel);
      window.removeEventListener("resize", placePanel);
    };
  }, [open, placePanel]);

  return <section ref={group} className="mt-4">
    <h3 className="text-sm font-medium text-ink-soft">{title}</h3>
    <UpdateList items={items.slice(0, 3)} />
    {items.length > 3 && <>
      <button ref={trigger} type="button" popoverTarget={id} aria-expanded={open} aria-controls={id} onClick={placePanel}
        className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-brand-deep hover:underline focus-visible:outline-2 focus-visible:outline-brand">
        更多{label}（{items.length - 3}）
        <ChevronDown size={14} aria-hidden="true" className={open ? "rotate-180" : undefined} />
      </button>
      <div ref={panel} id={id} popover="auto" role="region" aria-label={`${selected} · 更多${label}`}
        onToggle={(event) => setOpen(event.currentTarget.matches(":popover-open"))}
        className="knowledge-updates-popover fixed inset-auto m-0 max-w-none overflow-hidden rounded-xl border border-line-strong bg-surface text-ink shadow-lg">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4">
          <h4 className="text-sm font-semibold">更多{label} <span className="font-normal text-ink-soft">· {selected}</span></h4>
          <button type="button" popoverTarget={id} popoverTargetAction="hide" aria-label={`收起更多${label}`}
            className="grid size-11 shrink-0 place-items-center rounded-md text-ink-soft hover:bg-paper focus-visible:outline-2 focus-visible:outline-brand">
            <X size={17} aria-hidden="true" />
          </button>
        </header>
        <div className="scrollbar-thin min-h-0 overflow-y-auto overscroll-contain px-4">
          <UpdateList items={items.slice(3)} />
        </div>
      </div>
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
