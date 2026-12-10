import { Download } from "lucide-react";
import type { ReportDocument } from "@/lib/report-documents";

export default function ReportDocuments({ documents }: { documents: readonly ReportDocument[] }) {
  if (!documents.length) return null;
  return <section aria-label="报告原文" className="mb-8 rounded-lg border border-line bg-surface px-5 py-4">
    <h2 className="text-[13px] font-semibold text-ink">报告原文</h2>
    {documents.map((document) => <div key={document.downloadUrl} className="mt-3">
      <p className="text-[13px] font-medium text-ink">{document.title}</p>
      <p className="mt-1 text-[11px] text-ink-faint">{document.publisher} · {document.language} · PDF</p>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-[12px] text-brand-deep">
        <a href={document.downloadUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium underline"><Download size={13} />下载完整报告</a>
        <a href={document.landingUrl} target="_blank" rel="noreferrer" className="underline">发布方页面</a>
      </div>
    </div>)}
  </section>;
}
