import { ArrowUpRight } from "lucide-react";
import { knowledgeStatus, type ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";

export default function KnowledgePolicyCard({ item }: { item: ResolvedKnowledgePolicy }) {
  return <article id={`policy-${item.id}`} className="scroll-mt-20 border-b border-line py-5 first:pt-0 last:border-0">
    <p className="text-xs font-medium text-brand-deep">{item.region} · {knowledgeStatus(item)}</p>
    <h4 className="mt-2 text-sm font-semibold leading-relaxed text-ink">{item.title}</h4>
    <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.fresh ? item.summary : "此资料已到维护期限或适用核对节点，请先查阅原始文件确认当前状态。"}</p>
    <p className="mt-2 text-xs leading-relaxed text-ink-soft">核对截至 {item.reviewedOn} · {item.documentKind}{item.publishedOn ? ` · 原文发布 ${item.publishedOn}` : " · 原文发布日期未标注"}</p>
    <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-deep hover:underline">阅读发布机构原始页面<ArrowUpRight size={12} /></a>
    {!!item.evolution?.length && <details className="mt-3 text-xs leading-relaxed text-ink-soft">
      <summary className="cursor-pointer font-semibold text-brand-deep">文件演进 · 已核对 {item.evolution.length} 个节点</summary>
      <p className="mt-2">仅列出已核对的文件变化；报道、解读和日期到达不会自动生成节点。</p>
      <ol className="mt-3 space-y-3">{item.evolution.map((step) => <li key={step.id} className="border-l border-line pl-3">
        <p className="font-semibold text-ink"><time dateTime={step.occurredOn}>{step.occurredOn}</time> · {{ issued: "正式修订发布", amended: "规则修订", consultation_closed: "咨询已结束" }[step.stage]}</p>
        <p className="mt-1">{step.change}</p>
        <a href={step.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-brand-deep hover:underline">阅读该阶段依据 ↗</a>
        <p className="mt-1">核对 {step.reviewedOn} · {step.evidenceLocator}</p>
      </li>)}</ol>
    </details>}
    <details className="mt-3 text-xs leading-relaxed text-ink-soft">
      <summary className="cursor-pointer font-semibold text-brand-deep">适用范围、时间与核对依据</summary>
      <dl className="mt-3 space-y-2">
        {item.fresh && <><div><dt className="font-semibold text-ink">适用对象</dt><dd>{item.appliesTo}</dd></div><div><dt className="font-semibold text-ink">时间与阶段</dt><dd>{item.timing}</dd></div></>}
        <div><dt className="font-semibold text-ink">边界与待确认事项</dt><dd>{item.limitation}</dd></div>
        <div><dt className="font-semibold text-ink">依据</dt><dd>{item.issuer} · {item.documentVersion}<br />{item.evidenceLocator}</dd></div>
      </dl>
      <p className="mt-2">已阅读官方来源，不代表独立法律鉴证或对本企业的适用性判断。</p>
    </details>
  </article>;
}
