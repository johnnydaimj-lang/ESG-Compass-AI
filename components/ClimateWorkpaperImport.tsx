"use client";

import { useRef, useState } from "react";
import { importClimateWorkpaper, MAX_WORKPAPER_BYTES, type ResearchSession } from "@/lib/climate-workpaper-import";
import { SCENARIO_CATALOG } from "@/lib/climate-lab-model";

export default function ClimateWorkpaperImport({ onLoad, onUndo, canUndo }: { onLoad: (session: ResearchSession) => void; onUndo: () => void; canUndo: boolean }) {
  const [preview, setPreview] = useState<ResearchSession | null>(null), [error, setError] = useState(""), [loading, setLoading] = useState(false);
  const request = useRef(0);
  const panel = useRef<HTMLDetailsElement>(null);
  return <><details ref={panel} className="mt-4 text-xs text-ink-soft"><summary className="cursor-pointer font-semibold text-brand-deep">导入底稿继续研究</summary>
    <div aria-busy={loading} className="mt-3 space-y-3 rounded-md border border-line p-3">
      <p>选择本实验室导出的JSON（最多1MB），仅在浏览器读取。确认载入前保留当前填写；旧的个人自查记录将清除，需重新检查。</p>
      <label className="block">选择JSON底稿<input type="file" accept=".json,application/json" className="mt-2 block w-full text-xs file:mr-3 file:rounded file:border file:border-line file:bg-paper file:px-3 file:py-2" onChange={async event => {
        const file = event.target.files?.[0], token = ++request.current;
        event.target.value = "";
        setPreview(null); setError(""); setLoading(false);
        if (!file) return;
        if (file.size > MAX_WORKPAPER_BYTES) { setError("文件超过1MB，请选择单份JSON底稿。"); return; }
        setLoading(true);
        try { const session = importClimateWorkpaper(await file.text()); if (token === request.current) setPreview(session); }
        catch (reason) { if (token === request.current) setError(reason instanceof Error ? reason.message : "底稿读取失败，请重试。"); }
        finally { if (token === request.current) setLoading(false); }
      }} /></label>
      {loading && <p role="status">正在读取底稿…</p>}
      {error && <p role="alert">{error}</p>}
      {preview && <div className="space-y-2" role="status">
        <p className="break-words">待载入：{preview.input.entity || "未填写研究对象"} · {SCENARIO_CATALOG[preview.context.family].name} · {preview.context.scenarioId} · {preview.context.horizon} · {preview.context.risk}{preview.reference ? " · 含参考稿" : ""}</p>
        <p>载入将替换当前底稿，之后可撤销一次；不会改变上方教学模型。</p>
        <div className="flex flex-wrap gap-4"><button type="button" className="font-semibold text-brand-deep underline" onClick={() => { onLoad(preview); setPreview(null); if (panel.current) panel.current.open = false; }}>载入底稿</button><button type="button" onClick={() => setPreview(null)}>取消载入</button></div>
      </div>}
    </div>
  </details>{canUndo && <button type="button" className="mt-2 text-xs text-brand-deep underline" onClick={onUndo}>撤销载入，恢复此前填写</button>}</>;
}
