import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRegulationLookup } from "../lib/regulations";
import { isFeedEligible } from "../lib/feed-policy";
import { getEventSummary, getHomeLead, readingCopyBasis } from "../lib/reading-copy";
import type { ContentItem } from "../lib/contracts/content";

const contents: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
const base = contents.find((p) => isFeedEligible(p) && p.contentType === "政策")!;
const item = (titleZh: string, summaryZh = "该文件说明适用主体及后续安排，相关机构将按规定开展实施工作。") => ({ ...base, id: `new-${titleZh}`, title: titleZh, titleZh, summary: summaryZh, summaryZh, esgTopic: "ESG信披", region: "中国", leadZh: undefined, detailSummaryZh: undefined });
const recent = (p: ContentItem) => createRegulationLookup([p])("esg-disclosure", 20, "recent-updates");

test("reported mismatches and same-notice copies leave the disclosure panel without unpublishing events", () => {
  const cases = contents.filter((p) => /新型储能实施方案|实施全面节约战略行动方案|继续暂停实施商务部|中国长寿集团/.test(`${p.title} ${p.titleZh || ""}`));
  assert.ok(cases.some((p) => p.id === "src-ls6oro") && cases.some((p) => p.id === "src-1qb89yh"));
  for (const p of cases) {
    assert.ok(isFeedEligible(p), p.id);
    assert.deepEqual(recent(p), [], p.id);
    assert.deepEqual(recent({ ...p, id: `future-copy-${p.id}` }), [], "not an ID denylist");
  }
});

test("generic disclosure wording and metadata cannot masquerade as sustainability reporting", () => {
  for (const p of [
    item("关于新型储能政策的通知", "有关部门发布产业实施方案，通知未披露具体目标、适用范围和时间安排。"),
    item("证券监管机构就财务错报及披露失当采取执法措施", "公司年报存在现金虚增及财务信息披露失当，三名前董事被法院取消任职资格。"),
    item("IASB征求金融机构现金流信息意见", "国际财务报告准则基金会致力于制定会计和可持续性披露标准，征求投资者的看法。"),
    item("IFRS 16租赁准则实施后审议完成"),
    item("海洋热浪影响研究报告发布", "研究报告讨论气候变化影响，建议企业关注未来气候相关披露标准。"),
    item("欧盟简化绿色活动分类法技术筛选标准"),
  ]) assert.deepEqual(recent(p), [], p.titleZh);
});

test("substantive standards, assurance, climate finance disclosures and reporting taxonomy remain eligible", () => {
  for (const title of ["财政部征求企业可持续披露准则意见", "ISSB发布IFRS S1实施说明", "GRI发布行业报告标准", "可持续报告有限鉴证规则启动咨询", "企业气候相关财务信息披露要求更新", "欧盟分类法报告规则调整", "ISSB提议更新数字可持续性分类法"]) {
    assert.equal(recent(item(title)).length, 1, title);
  }
  assert.equal(recent(item("关于公开征求意见的通知", "此次咨询涉及企业可持续发展报告编制标准，拟细化重要性评估及报告范围。" )).length, 1);
  const low = item("ISSB发布IFRS S1实施说明");
  assert.deepEqual(recent({ ...low, pipeline: { ...low.pipeline!, score: 29 } }), []);
});

test("the short suspension notice explains both the period and affected measures", () => {
  for (const id of ["src-ls6oro", "src-sz8sxz", "src-1ftz0tn"]) {
    const p = contents.find((p) => p.id === id)!;
    assert.equal(p.readingCopyBasis, readingCopyBasis(p));
    const detail = getEventSummary(p);
    for (const fact of ["2026年11月11日", "2027年1月10日", "超硬材料", "稀土", "锂电池", "人造石墨", "2025年第70号"]) assert.ok(detail.includes(fact), `${id}: ${fact}`);
    assert.ok(getHomeLead(p).length <= 200 && detail.length <= 600 && p.summaryZh!.length <= 300);
    assert.ok(!detail.includes("未披露暂停期限") && !p.recommended);
    assert.ok(p.sourceRefs?.some((r) => r.sourceName.includes("背景资料") && r.publishedAt === "2025-11-10"));
  }
});
