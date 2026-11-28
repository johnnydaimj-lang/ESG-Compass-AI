import { caseInputHash, type EvaluationCase } from "./quality";
import { isPeriodicRoundupTitle } from "../roundup-policy";
import { isProceduralConferenceNews } from "../conference-policy";
import { hasEditorialFirstPerson, hasMetaSummaryCommentary, isTitleEcho } from "../pipeline/summary-quality";
import { cosineSimilarity } from "../pipeline/text";
import { sourceKey } from "../policy-context";

// Review assistance, not a prediction bundle or gold. Never read existing scores or curation.
export function preannotate(entry: EvaluationCase) {
  const flags: string[] = [];
  let blocked = false;
  let insufficient = false;
  for (const { content: c } of entry.materials) {
    const title = c.titleZh || c.title, summary = c.summaryZh || c.summary;
    if (isPeriodicRoundupTitle(c.title) || isPeriodicRoundupTitle(c.titleZh || "")) { flags.push("周期性回顾：不作为独立事件"); blocked = true; }
    if (isProceduralConferenceNews(`${c.title} ${c.titleZh || ""}`, summary)) { flags.push("疑似纯会务/行程：需确认是否存在具体ESG变化"); blocked = true; }
    if (!summary || isTitleEcho(title, summary) || summary.length < 20) { flags.push("摘要材料不足或复述标题：需回原文补事实"); insufficient = true; }
    if (hasEditorialFirstPerson(summary) || hasMetaSummaryCommentary(summary) || summary.length > 300) { flags.push("中文摘要需要编辑修正"); insufficient = true; }
    if (!Number.isFinite(Date.parse(c.publishedAt))) { flags.push("报道日期无效：不得以采集日补齐"); insufficient = true; }
    if (!/[\u3400-\u9fff]/u.test(title) || !/[\u3400-\u9fff]/u.test(summary)) { flags.push("中文标题/摘要待补，不等于原事件无价值"); insufficient = true; }
    if (/宣布|计划|承诺|拟|propos|pledge|plan|commit/i.test(`${c.title} ${summary}`)) flags.push("核对计划/承诺与实际执行阶段，避免提前写成落地效果");
    if (/调查|指控|诉讼|alleg|investigat|lawsuit/i.test(`${c.title} ${summary}`)) flags.push("核对指控、调查与裁决/处罚的证据阶段");
  }
  let relationHint: string | null = null;
  if (entry.kind === "relation") {
    const [a, b] = entry.materials.map((m) => m.content);
    const aUrl = sourceKey(a.articleUrl || ""), bUrl = sourceKey(b.articleUrl || "");
    const similarity = cosineSimilarity(`${a.title} ${a.summary}`, `${b.title} ${b.summary}`);
    relationHint = aUrl && aUrl === bUrl ? "可能为同一文档的重复收录"
      : similarity >= 0.85 ? "词面接近，优先检查转载；不能据此认定同一事实"
      : "关系待判：核对主体、文档、地域、日期及是否有实质新增事实";
    flags.push("逐篇核验原文与关系；同议题、同公司或不同发布日期均不足以证明进展");
  }
  flags.push("仅依据冻结快照辅助检查，未逐篇核验原始披露，不构成专业复核");
  return { caseId: entry.id, inputHash: caseInputHash(entry), method: "rule-assisted-preview-v1",
    status: "pending_review", suggestedDisposition: blocked ? "exclude_candidate" : insufficient ? "needs_material_or_editing" : "consider_for_review",
    suggestedCurated: null, relationHint, flags: [...new Set(flags)], expected: null };
}
