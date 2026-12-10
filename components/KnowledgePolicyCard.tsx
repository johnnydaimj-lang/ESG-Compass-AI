import { ArrowUpRight } from "lucide-react";
import { knowledgeStatus, type ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";

export function KnowledgeAttachments({ item }: { item: ResolvedKnowledgePolicy }) {
  if (!item.fresh || !item.attachments?.length) return null;
  return <div className="mt-4 text-xs leading-relaxed">
    <p className="font-semibold text-ink">发布方配套文件</p>
    <ul className="mt-2 grid gap-x-5 gap-y-1 sm:grid-cols-2">{item.attachments.map((file) => <li key={file.sourceUrl}>
      <a href={file.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 py-2 text-brand-deep underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand">{file.title}<ArrowUpRight size={13} className="shrink-0" aria-hidden="true" /></a>
    </li>)}</ul>
  </div>;
}

export default function KnowledgePolicyCard({ item, showAttachments = false }: { item: ResolvedKnowledgePolicy; showAttachments?: boolean }) {
  const status = !item.fresh ? knowledgeStatus(item) : item.region === "全球" ? "全球参考" : {
    current: "现行要求", proposed: "草案 / 拟议", guidance: "指引 / 说明", adopted_future: "已发布 · 待适用",
  }[item.status];

  return <article id={`policy-${item.id}`} className="scroll-mt-20 border-b border-line py-5 first:pt-0 last:border-0">
    <h4 className="text-[15px] font-semibold leading-relaxed text-ink">{item.title}</h4>
    <p className={`mt-1 text-xs ${item.fresh ? "text-brand-deep" : "font-semibold text-warn"}`}>{item.region} · {status}</p>
    <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.fresh ? item.summary : "核对已到期，请先查阅原文确认当前状态。"}</p>
    <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <details className="min-w-0 flex-1 text-xs leading-relaxed text-ink-soft">
        <summary className="min-h-9 cursor-pointer py-2 font-medium text-brand-deep">资料说明</summary>
        <dl className="mt-2 space-y-3">
          {item.fresh && <><div><dt className="font-semibold text-ink">涉及对象</dt><dd>{item.appliesTo}</dd></div><div><dt className="font-semibold text-ink">时间与阶段</dt><dd>{item.timing}</dd></div></>}
          <div><dt className="font-semibold text-ink">使用提示</dt><dd>{item.limitation}</dd></div>
          <div><dt className="font-semibold text-ink">来源与核对</dt><dd>核对 {item.reviewedOn} · {{ "官方指引": "指引 / 说明", "官方公告": "公告", "咨询文件": "征求意见文件", "法规原文": "法规 / 规则原文" }[item.documentKind]}{item.publishedOn ? ` · 原文发布 ${item.publishedOn}` : ""}<br />{item.issuer} · {item.documentVersion}<br />{item.evidenceLocator}</dd></div>
        </dl>
        {!showAttachments && <KnowledgeAttachments item={item} />}
        {item.fresh && !!item.officialReadings?.length && <div className="mt-4">
          <p className="font-semibold text-ink">发布方解读</p>
          <ul className="mt-2 space-y-2">{item.officialReadings.map((reading) => <li key={reading.sourceUrl}>
            <a href={reading.sourceUrl} target="_blank" rel="noreferrer" className="text-brand-deep underline-offset-4 hover:underline">{reading.title} ↗</a>
          </li>)}</ul>
        </div>}
        {!!item.evolution?.length && <div className="mt-4">
          <p className="font-semibold text-ink">文件演进</p>
          <ol className="mt-2 space-y-3">{item.evolution.map((step) => <li key={step.id}>
            <p className="font-medium text-ink"><time dateTime={step.occurredOn}>{step.occurredOn}</time> · {{ issued: "正式修订发布", amended: "规则修订", consultation_closed: "咨询已结束" }[step.stage]}</p>
            <p className="mt-1">{step.change}</p>
            <a href={step.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-brand-deep underline-offset-4 hover:underline">该阶段原文 ↗</a>
            <p className="mt-1">核对 {step.reviewedOn} · {step.evidenceLocator}</p>
          </li>)}</ol>
        </div>}
      </details>
      <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-9 shrink-0 items-center gap-1 text-xs font-medium text-brand-deep underline-offset-4 hover:underline">原文<ArrowUpRight size={13} aria-hidden="true" /></a>
    </div>
    {showAttachments && <KnowledgeAttachments item={item} />}
  </article>;
}
