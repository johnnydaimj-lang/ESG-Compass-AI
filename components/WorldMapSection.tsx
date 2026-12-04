"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import world from "@/data/world-map-asset.json";
import { CHINA_MAP_IDS, countryLabel, mapRegionForCountry, regionCountryIds, regionDisplayName } from "@/lib/world-regions";
import { knowledgeRegionCount, type ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";
import type { ZoneRegion } from "@/lib/zones-data";

const countries = world.countryIds.filter((id) => !["hk", "mo", "tw"].includes(id))
  .map((id) => ({ id, name: countryLabel(id), shapes: id === "cn" ? [...CHINA_MAP_IDS] : [id] }));

type Transform = { scale: number; x: number; y: number };

export default function WorldMapSection({ regions, zoneName, policies = [], selected, onRegionChange }: {
  regions: Pick<ZoneRegion, "name">[]; zoneName: string;
  policies?: ResolvedKnowledgePolicy[];
  selected: string; onRegionChange: (region: string) => void;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number; startX: number; startY: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [transform, setTransform] = useState<Transform>({ scale: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const knownRegions = useMemo(() => [...new Set([...policies.map((item) => regionDisplayName(item.region)), ...regions.map((item) => regionDisplayName(item.name))])], [policies, regions]);
  const singleRegions = knownRegions.filter((name) => regionCountryIds(name).length === 1);
  const options = [...new Set([...knownRegions, ...countries.map((item) => item.name)])]
    .filter((name) => !["全球", "国际", "中国"].includes(name)).sort((a, b) => a.localeCompare(b, "zh-CN"));
  const freshPolicies = policies.filter((item) => item.fresh);
  const covered = new Set(freshPolicies.flatMap((item) => item.countryIds));
  const coveredRegions = knowledgeRegionCount(freshPolicies);
  const highlight = new Set([...regionCountryIds(selected), ...countries.filter((item) => item.name === selected).map((item) => item.id)]);

  const clamp = useCallback((next: Transform): Transform => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || next.scale <= 1) return { scale: next.scale, x: 0, y: 0 };
    return {
      scale: next.scale,
      x: Math.min(0, Math.max(rect.width * (1 - next.scale), next.x)),
      y: Math.min(0, Math.max(rect.height * (1 - next.scale), next.y)),
    };
  }, []);

  const zoomBy = useCallback((step: number, clientX?: number, clientY?: number) => {
    setTransform((current) => {
      const scale = Math.min(4, Math.max(1, current.scale + step));
      if (scale === current.scale) return current;
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect || scale === 1) return { scale, x: 0, y: 0 };
      const anchorX = clientX === undefined ? rect.width / 2 : clientX - rect.left;
      const anchorY = clientY === undefined ? rect.height / 2 : clientY - rect.top;
      const ratio = scale / current.scale;
      return clamp({ scale, x: anchorX - (anchorX - current.x) * ratio, y: anchorY - (anchorY - current.y) * ratio });
    });
  }, [clamp]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    function wheel(event: WheelEvent) {
      if ((!event.ctrlKey && !event.metaKey) || !event.deltaY) return;
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? 0.25 : -0.25, event.clientX, event.clientY);
    }
    // React's delegated wheel listener is passive.
    viewport.addEventListener("wheel", wheel, { passive: false });
    return () => viewport.removeEventListener("wheel", wheel);
  }, [zoomBy]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    if (transform.scale <= 1) return;
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, startX: transform.x, startY: transform.y, moved: false };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    setTransform((current) => clamp({ ...current, x: drag.startX + dx, y: drag.startY + dy }));
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
  }

  function onMapKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "+" || event.key === "=") { event.preventDefault(); zoomBy(0.5); }
    if (event.key === "-") { event.preventDefault(); zoomBy(-0.5); }
    if (event.key === "0" || event.key === "Escape") { event.preventDefault(); setTransform({ scale: 1, x: 0, y: 0 }); }
    const distance = 36;
    const directions: Record<string, [number, number]> = { ArrowLeft: [distance, 0], ArrowRight: [-distance, 0], ArrowUp: [0, distance], ArrowDown: [0, -distance] };
    if (transform.scale > 1 && directions[event.key]) {
      event.preventDefault();
      const [x, y] = directions[event.key];
      setTransform((current) => clamp({ ...current, x: current.x + x, y: current.y + y }));
    }
  }

  return <section aria-labelledby="world-requirements-title" className="min-w-0">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-semibold tracking-wide text-brand-deep">01 · 地区探索</p>
        <h2 id="world-requirements-title" className="mt-1 text-xl font-semibold tracking-tight text-ink">全球要求地图</h2>
      </div>
      {selected !== "全球" && <button type="button" onClick={() => onRegionChange("全球")} className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-brand-deep hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand"><RotateCcw size={14} />查看全球</button>}
    </div>

    <label className="mt-5 block text-xs font-medium text-ink-soft">国家 / 地区
      <select aria-label="国家 / 地区" value={selected} onChange={(event) => onRegionChange(event.target.value)} className="mt-2 min-h-11 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand">
        <option>全球</option><option>中国</option>
        <optgroup label="其他国家 / 地区">{options.map((name) => <option key={name}>{name}</option>)}</optgroup>
      </select>
    </label>
    <p className="mt-3 text-xs leading-relaxed text-ink-soft">{coveredRegions ? `已核对 ${coveredRegions} 个国家 / 地区 · ${freshPolicies.length} 项资料` : freshPolicies.length ? `已核对 ${freshPolicies.length} 项全球参考 · 地区要求待补充` : "暂无近期核对资料 · 地区要求待补充"}</p>
    {selected === "欧盟" && <p className="mt-2 text-xs leading-relaxed text-ink-soft">欧盟共同制度；成员国补充要求须另行核对。</p>}

    <div className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-3 py-2.5 sm:px-4">
        <p id="map-instructions" className="text-xs text-ink-soft">点选地区；按住 Ctrl / ⌘ 滚轮缩放，放大后拖动</p>
        <div role="group" aria-label="地图缩放" className="flex items-center gap-1">
          <button type="button" aria-label="缩小地图" disabled={transform.scale === 1} onClick={() => zoomBy(-0.5)} className="flex h-9 w-9 items-center justify-center rounded-md text-ink-soft hover:bg-paper focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-35"><Minus size={15} /></button>
          <span className="w-12 text-center text-xs tabular-nums text-ink-soft">{Math.round(transform.scale * 100)}%</span>
          <button type="button" aria-label="放大地图" disabled={transform.scale === 4} onClick={() => zoomBy(0.5)} className="flex h-9 w-9 items-center justify-center rounded-md text-ink-soft hover:bg-paper focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-35"><Plus size={15} /></button>
          <button type="button" aria-label="重置地图" disabled={transform.scale === 1} onClick={() => setTransform({ scale: 1, x: 0, y: 0 })} className="ml-1 flex h-9 w-9 items-center justify-center rounded-md text-ink-soft hover:bg-paper focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-35"><RotateCcw size={14} /></button>
        </div>
      </div>
      <div ref={viewportRef} tabIndex={0} role="region" aria-label="可缩放、可拖动的世界地图" aria-describedby="map-instructions"
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
        onPointerLeave={(event) => { if (!dragRef.current?.moved) endDrag(event); }}
        onLostPointerCapture={endDrag} onKeyDown={onMapKeyDown}
        className={`relative aspect-[1.75/1] overflow-hidden bg-paper outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${transform.scale > 1 ? dragging ? "cursor-grabbing" : "cursor-grab" : "cursor-default"}`}
        style={{ touchAction: transform.scale > 1 ? "none" : "pan-y" }}>
        <svg viewBox={world.viewBox} className="block h-full w-full select-none" style={{ transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`, transformOrigin: "0 0", willChange: transform.scale > 1 ? "transform" : "auto" }} role="group" aria-label={`${zoneName} 全球资料覆盖地图`}>
          {countries.map((location) => {
            const region = mapRegionForCountry(location.id, singleRegions);
            const active = selected !== "全球" && location.shapes.some((id) => highlight.has(id));
            const hasEvidence = location.shapes.some((id) => covered.has(id));
            return <g key={location.id} data-map-country={location.id} tabIndex={location.id === countries[0].id ? 0 : -1} role="button" aria-pressed={active}
              aria-label={`${location.name}：${hasEvidence ? "有已核对资料" : "资料待补充"}`}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); onRegionChange(region); }
                if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
                  event.preventDefault(); event.stopPropagation();
                  const shapes = Array.from(event.currentTarget.parentElement!.querySelectorAll<SVGGElement>("[data-map-country]"));
                  const direction = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1;
                  shapes[(shapes.indexOf(event.currentTarget) + direction + shapes.length) % shapes.length].focus();
                }
              }} onClick={(event) => { if (!suppressClick.current || event.detail === 0) onRegionChange(region); }}
              className="cursor-inherit hover:opacity-70 focus-visible:outline-2 focus-visible:outline-brand"
              cursor={transform.scale === 1 ? "pointer" : undefined}
              style={{ fill: active ? "var(--color-brand)" : hasEvidence ? "var(--color-brand-line)" : "var(--color-line)", stroke: "var(--color-surface)", strokeWidth: 0.6 }}>
              <title>{`${location.name} · ${hasEvidence ? "有已核对资料" : "资料待补充"}`}</title>
              {location.shapes.map((id) => <use key={id} href={`${world.src}#country-${id}`} />)}
            </g>;
          })}
        </svg>
      </div>
    </div>
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-soft" aria-label="地图图例">
      <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />所选地区</span>
      <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand-line" aria-hidden="true" />有资料</span>
      <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-line" aria-hidden="true" />待补充</span>
    </div>
  </section>;
}
