import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveKnowledgeEvidence, knowledgeRegionCount } from "../lib/knowledge-policy";
import { selectKnowledgePolicies, knowledgeTimeline } from "../lib/knowledge-browser";
import { collectKnowledgeReviewCandidates } from "../lib/knowledge-monitor";
import { isFeedEligible } from "../lib/feed-policy";
import KnowledgeLibrary from "../components/KnowledgeLibrary";
import type { ContentItem } from "../lib/contracts/content";

const data = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
const refs = resolveKnowledgeEvidence(data, "esg-disclosure", "2026-12-07").policies;
const ids = ["global-gri-universal-2021", "global-ifrs-s1-2023", "global-ifrs-s2-2023", "global-sasb-industry-standards", "tnfd-recommendations-2026", "global-issa5000-assurance"];

test("six international standards and frameworks are visible first without becoming jurisdiction coverage", () => {
  const global = refs.filter((p) => p.region === "全球");
  assert.deepEqual(global.map((p) => p.id), ids);
  assert.ok(global.every((p) => p.fresh && !p.countryIds.length && p.status === "guidance"));
  assert.equal(knowledgeRegionCount(refs), knowledgeRegionCount(refs.filter((p) => p.region !== "全球")));
  for (const region of ["中国", "美国", "英国", "法国"]) assert.ok(selectKnowledgePolicies(refs, region).every((p) => p.region !== "全球"));
  const html = renderToStaticMarkup(createElement(KnowledgeLibrary, { policies: refs, selected: "全球" }));
  for (const id of ids) assert.ok(html.includes(`id="policy-${id}"`), id);
  assert.equal([...html.matchAll(/id="policy-/g)].length, 6);
  const tnfd = global.find((p) => p.id === "tnfd-recommendations-2026")!;
  assert.equal(resolveKnowledgeEvidence(data, "biodiversity", "2026-12-07").policies.find((p) => p.id === tnfd.id)?.sourceUrl, tnfd.sourceUrl);
  assert.ok(!knowledgeTimeline(global).some((p) => p.date === "2027-01-01"));
});

test("international disclosure keywords create review candidates and retain public feed gates", () => {
  const items: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
  const base = items.find(isFeedEligible)!;
  for (const title of ["GRI Universal Standards revision", "SASB industry metrics", "TNFD recommendations", "IFRS S1 implementation"]) {
    const item = { ...base, id: title, title, titleZh: "国际机构更新编报方法", summary: "Update", summaryZh: "官方文件细化企业编报方法和信息边界，具体适用版本仍需核对原文。", region: "全球", publishedAt: "2026-12-06T00:00:00Z" };
    const result = collectKnowledgeReviewCandidates([item], refs, [], "2026-12-07");
    assert.equal(result.length, 1, title);
    assert.ok(result[0].candidateZoneIds?.includes("esg-disclosure"));
    assert.equal(result[0].status, "pending_primary_review");
    assert.deepEqual(collectKnowledgeReviewCandidates([{ ...item, pipeline: { ...item.pipeline!, score: 29 } }], refs, [], "2026-12-07"), []);
  }
});
