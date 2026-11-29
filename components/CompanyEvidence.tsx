import { ArrowUpRight } from "lucide-react";
import type { CompanyEvidence as Evidence } from "@/lib/company-evidence";
import CompanyLearning from "./CompanyLearning";

export default function CompanyEvidence({ evidence }: { evidence: Evidence }) {
  return <section aria-labelledby="company-evidence-title" className="mb-8 rounded-lg border border-line bg-surface px-5 py-4">
    <h2 id="company-evidence-title" className="text-[13px] font-semibold text-ink">企业事件：依据与启示</h2>
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
      <span className="rounded bg-paper px-2 py-1 text-ink-soft">{evidence.primary.role === "regulator_notice" ? "监管机构公告" : "企业自身披露"}</span>
      <span className="text-ink-faint">{evidence.primary.publisher} · 原文 {evidence.primary.publishedOn}</span>
      <a href={evidence.primary.url} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 font-medium text-brand-deep underline">查看一手依据<ArrowUpRight size={12} /></a>
    </div>
    <ul className="mt-3 list-disc space-y-2 pl-4 text-[13px] leading-relaxed text-ink-soft">
      {evidence.facts.map((fact) => <li key={fact}>{fact}</li>)}
    </ul>
    <p className="mt-3 text-[10px] leading-relaxed text-ink-faint">原文定位：{evidence.primary.locator} · 核对 {evidence.checkedOn}</p>
    <CompanyLearning learning={evidence.learning} />
  </section>;
}
