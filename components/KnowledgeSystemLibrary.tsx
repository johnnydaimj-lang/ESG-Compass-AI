"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ResolvedKnowledgePolicy } from "@/lib/knowledge-policy";
import type { KnowledgeSystem } from "@/lib/knowledge-systems";
import KnowledgePolicyCard from "./KnowledgePolicyCard";
import type { KnowledgeLearning } from "@/lib/knowledge-learning";

export default function KnowledgeSystemLibrary({ systems, policies, learning = [] }: { systems: KnowledgeSystem[]; policies: ResolvedKnowledgePolicy[]; learning?: KnowledgeLearning[] }) {
  const [remainingLimit, setRemainingLimit] = useState(6);
  const byId = new Map(policies.map((p) => [p.id, p]));
  const groups = systems.map((group) => ({ ...group, sections: group.sections.map((section) => ({ ...section, items: section.policyIds.flatMap((id) => byId.has(id) ? [byId.get(id)!] : []) })).filter((section) => section.items.length) })).filter((group) => group.sections.length);
  const groupedIds = new Set(groups.flatMap((group) => group.sections.flatMap((section) => section.items.map((p) => p.id))));
  const remaining = policies.filter((p) => !groupedIds.has(p.id));
  return <div className="mt-5">
    <p className="max-w-prose text-sm leading-relaxed text-ink-soft">{systems[0]?.zoneId === "esg-disclosure"
      ? "按机构与适用市场阅读：先判断报告要求，再找编制指南和配套文件。各机构文件可能并行适用。"
      : systems[0]?.zoneId === "sustainable-supply-chain"
      ? "先按经营地区判断义务，再选择行业工具、矿产模板或客户要求。问卷、评级与审核各有用途。"
      : systems[0]?.zoneId === "biodiversity"
      ? "从地点和业务活动识别自然依赖与影响，再选择目标、应对和披露方法。项目许可另行核对。"
      : systems[0]?.zoneId === "circular-economy"
      ? "沿设计、使用、回收及材料流转核对要求。按产品和市场判断阶段，环境声明须有对应证据。"
      : systems[0]?.zoneId === "green-finance"
      ? "先辨资金用途与绩效挂钩，再核对项目分类、转型路径和报告。融资标签须有持续证据支持。"
      : systems[0]?.zoneId === "esg-rating"
      ? "先看评级衡量什么，再比较方法、年份与同行。数据核对和正式异议分别处理，分数不直接换算。"
      : systems[0]?.zoneId === "climate-risk"
      ? "先分清物理路径和转型情景，再连接企业经营、应对与财务披露。分析工具不等于当地风险结论。"
      : "先读国际原则与尽调方法，再按经营地区核对要求。倡议、指南与法律分别判断。"}</p>
    <div className="mt-5 border-t border-line">
      {groups.map((group) => <details key={group.id} name="knowledge-institution" id={`system-${group.id}`} className="group scroll-mt-36 border-b border-line px-4 py-1 open:my-3 open:rounded-xl open:border open:border-line-strong open:bg-surface sm:px-5">
        <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
          <span className="min-w-0"><span className="block text-[15px] font-semibold text-ink group-open:text-brand-deep">{group.issuer}</span><span className="mt-1 block text-xs leading-relaxed text-ink-soft">{group.region} · {group.role}</span></span>
          <span className="inline-flex shrink-0 items-center gap-2 text-xs text-brand-deep">{group.sections.reduce((n, s) => n + s.items.length, 0)}项<ChevronDown size={16} className="transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" /></span>
        </summary>
        <div className="pb-6">
          <p className="max-w-prose text-sm leading-relaxed text-ink-soft">{group.summary}</p>
          {group.id === "supply-customer-examples" && <a href="https://www.ifrs.org/content/dam/ifrs/sasb/general/sics-industry-list-10102025.pdf" target="_blank" rel="noreferrer" className="mt-1 inline-block min-h-10 py-2 text-xs text-brand-deep hover:underline">行业分类依据 · SASB SICS ↗</a>}
          {learning.filter((entry) => entry.kind === "warning" && entry.systemIds?.includes(group.id)).map((entry) => <aside key={entry.id} aria-label="相关合规提醒" className="mt-4 rounded-lg border border-line-strong bg-paper px-4 py-3 text-xs leading-relaxed text-ink-soft">
            <p className="font-semibold text-ink">中国业务 · RBA反制措施</p><p className="mt-1 max-w-prose">{entry.summary}</p>
            <div className="mt-2 flex flex-wrap gap-x-4"><a href={entry.sources[0].href} target="_blank" rel="noreferrer" className="inline-block min-h-9 py-2 text-brand-deep hover:underline">中国商务部原文 ↗</a><a href="#topic-learning" className="inline-block min-h-9 py-2 text-brand-deep hover:underline">查看适用边界与管理启发</a></div>
          </aside>)}
          {group.contextSource && <a href={group.contextSource.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block py-2 text-xs text-brand-deep hover:underline">机构角色依据 ↗</a>}
          {group.relationships.some((link) => byId.has(link.from) && byId.has(link.to)) && <details className="mt-3 text-xs leading-relaxed text-ink-soft">
            <summary className="min-h-10 cursor-pointer py-2 font-medium text-brand-deep">文件之间如何衔接</summary>
            <ul className="mt-1 space-y-2">{group.relationships.filter((link) => byId.has(link.from) && byId.has(link.to)).map((link) => <li key={`${link.from}:${link.to}`}>{link.note}<a href={link.sourceUrl} target="_blank" rel="noreferrer" className="ml-2 inline-block py-1 text-brand-deep hover:underline">关系依据 ↗</a></li>)}</ul>
          </details>}
          {group.sections.map((section) => {
            const body = <><p className="mt-1 text-xs leading-relaxed text-ink-soft">{section.description}</p><div className="mt-4 grid gap-x-8 gap-y-6 lg:grid-cols-2 [&>article]:border-0 [&>article]:pt-0">{section.items.map((item) => <KnowledgePolicyCard key={item.id} item={item} showAttachments />)}</div></>;
            return group.id === "supply-customer-examples" ? <details key={section.title} name="knowledge-customer-industry" className="mt-3 border-t border-line py-2">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-2 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-brand">{section.title}<span className="inline-flex shrink-0 items-center gap-2 text-xs font-normal text-brand-deep">{section.items.length}项<ChevronDown size={14} aria-hidden="true" /></span></summary>{body}
            </details> : <section key={section.title} className="mt-6 border-t border-line pt-5"><h3 className="text-sm font-semibold text-ink">{section.title}</h3>{body}</section>;
          })}
        </div>
      </details>)}
    </div>
    {!!remaining.length && <div className="mt-8"><h3 className="text-sm font-semibold text-ink">{systems.some((group) => group.region === "全球") ? "各地区要求与官方说明" : "其他参考资料"}</h3><div className="mt-4 grid gap-x-8 lg:grid-cols-2">{remaining.slice(0, remainingLimit).map((item) => <KnowledgePolicyCard key={item.id} item={item} />)}</div>
      {remaining.length > remainingLimit && <button type="button" onClick={() => setRemainingLimit(remainingLimit + 6)} className="mt-6 min-h-11 rounded-md border border-line px-4 text-sm font-semibold text-brand-deep hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">查看更多资料（{remaining.length - remainingLimit}）</button>}
    </div>}
  </div>;
}
