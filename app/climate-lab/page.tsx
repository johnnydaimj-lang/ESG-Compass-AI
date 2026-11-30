import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import ClimateRiskLab from "@/components/ClimateRiskLab";
import { CLIMATE_RISK_CASES } from "@/lib/climate-risk-cases";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "气候风险实验室",
  description: "通过地点、气候与转型情景理解经营和财务影响。",
};

export default function ClimateLabPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center gap-1.5 text-[13px] text-ink-soft transition-colors hover:text-brand-deep">
          <ArrowLeft size={14} />返回首页
        </Link>
        <Link href="/zones/climate-risk" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-deep transition-opacity hover:opacity-70">
          查看气候法规与事件 <ArrowRight size={13} />
        </Link>
      </div>

      <section>
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-deep">ESG Compass Labs · 产品实验</div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">气候风险实验室</h1>
        <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">以企业的地点、业务与经营依赖为起点，探索不同情景下的风险、可能影响与应对，并整理报告准备底稿。</p>
      </section>

      <ClimateRiskLab cases={CLIMATE_RISK_CASES} />
    </div>
  );
}
