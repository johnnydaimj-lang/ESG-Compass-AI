import type { CompanyLearning as Learning } from "@/lib/company-learning";

export default function CompanyLearning({ learning }: { learning: Learning }) {
  return <div className="mt-3 border-t border-line pt-3">
    <p className="text-xs leading-relaxed text-ink-soft"><span className="font-semibold text-ink">影响如何传导：</span>{learning.mechanism}</p>
    <details className="mt-3">
      <summary className="cursor-pointer text-xs font-semibold text-brand-deep">对照自身：哪些问题值得检查</summary>
      <p className="mt-3 text-xs leading-relaxed text-ink-soft"><span className="font-medium text-ink">适用前提：</span>{learning.appliesWhen}</p>
      <ul className="mt-2 list-disc space-y-2 pl-4 text-xs leading-relaxed text-ink-soft">
        {learning.checks.map((question) => <li key={question}>{question}</li>)}
      </ul>
      <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">判断边界：{learning.caveat}</p>
      <p className="mt-2 text-[10px] text-ink-faint">以上为基于案例的编辑分析与检查提示。</p>
    </details>
  </div>;
}
