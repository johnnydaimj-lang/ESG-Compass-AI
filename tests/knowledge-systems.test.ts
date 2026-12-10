import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveKnowledgeEvidence } from "../lib/knowledge-policy";
import { resolveKnowledgeSystems } from "../lib/knowledge-systems";
import { selectKnowledgePolicies, knowledgeTimeline } from "../lib/knowledge-browser";
import KnowledgeLibrary from "../components/KnowledgeLibrary";
import KnowledgePolicyCard from "../components/KnowledgePolicyCard";

const asOf = "2026-12-08";
const evidence = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
const raw = JSON.parse(readFileSync("data/knowledge-systems.json", "utf8"));
const policies = resolveKnowledgeEvidence(evidence, "esg-disclosure", asOf).policies;
const systems = resolveKnowledgeSystems(raw, "esg-disclosure", policies, asOf);

test("China systems cover nineteen documents once, retaining board and jurisdiction boundaries", () => {
  assert.equal(systems.length, 7);
  const ids = systems.flatMap((group) => group.sections.flatMap((s) => s.policyIds));
  assert.equal(ids.length, 19); assert.equal(new Set(ids).size, 19);
  assert.deepEqual(new Set(ids), new Set(selectKnowledgePolicies(policies, "中国").map((p) => p.id)));
  const sse = systems.find((s) => s.id === "cn-sse-system")!;
  assert.equal(sse.relationships.length, 4);
  assert.ok(!sse.relationships.some((r) => r.from.includes("governance") || r.to.includes("governance")), "parallel governance obligations are not invented parent edges");
  const bse = policies.find((p) => p.id === "cn-bse-sustainability-rule-11")!;
  assert.equal(bse.status, "guidance"); assert.ok(bse.appliesTo.includes("自愿"));
  assert.deepEqual(resolveKnowledgeSystems(raw, "climate-risk", policies, asOf), []);
});

test("invalid, missing, stale or cross-jurisdiction membership cannot assert a document system", () => {
  const sse = raw.groups.find((s: { id: string }) => s.id === "cn-sse-system");
  for (const patch of [{ region: "中国香港" }, { reviewedOn: "2026-12-09" }, { reviewedOn: "2026-02-30" }, { reviewedOn: "2026-09-01" }, { sections: [{ title: "Mixed", description: "Invalid", policyIds: ["cn-sse-sustainability-rule-14", "hk-climate-reporting-phases"] }] }]) {
    assert.deepEqual(resolveKnowledgeSystems({ version: 1, groups: [{ ...sse, ...patch }] }, "esg-disclosure", policies, asOf), []);
  }
  assert.deepEqual(resolveKnowledgeSystems({ version: 1, groups: [sse] }, "esg-disclosure", policies.filter((p) => p.id !== "cn-sse-sustainability-rule-14"), asOf), []);
  const broken = { ...sse, relationships: sse.relationships.map((r: object) => ({ ...r, sourceUrl: "https://example.com/unrelated" })) };
  assert.deepEqual(resolveKnowledgeSystems({ version: 1, groups: [broken] }, "esg-disclosure", policies, asOf)[0].relationships, []);
  const csrc = raw.groups.find((s: { id: string }) => s.id === "cn-csrc-system");
  assert.equal(resolveKnowledgeSystems({ version: 1, groups: [{ ...csrc, contextSource: { ...csrc.contextSource, issuerHost: "example.com" } }] }, "esg-disclosure", policies, asOf)[0].contextSource, undefined);
});

test("attachments require their reviewed parent catalogue and are not standalone laws or timeline steps", () => {
  const sse = policies.find((p) => p.id === "cn-sse-reporting-guide-2026")!;
  assert.equal(sse.attachments?.length, 5);
  assert.deepEqual(sse.attachments!.map((a) => a.title), ["第一号 总体要求与披露框架", "第二号 应对气候变化", "第三号 污染物排放", "第四号 能源利用", "第五号 水资源利用"]);
  assert.equal(knowledgeTimeline([sse]).length, 1);
  const file = sse.attachments![0];
  const invalid = [{ ...file, sourcePageUrl: "https://www.sse.com.cn/unrelated" }, { ...file, sourceUrl: file.sourceUrl.replace("https:", "http:") }, { ...file, issuerHost: "example.com" }, { ...file, evidenceLocator: "" }, { ...file, reviewedOn: "2026-12-09" }];
  const checked = resolveKnowledgeEvidence({ version: 1, policies: [{ ...sse, attachments: [...invalid, file, file] }], trends: [] }, "esg-disclosure", asOf).policies[0];
  assert.deepEqual(checked.attachments, [file]);
  const expired = resolveKnowledgeEvidence({ version: 1, policies: [{ ...sse, reviewedOn: "2027-03-01" }], trends: [] }, "esg-disclosure", "2027-03-01").policies[0];
  assert.deepEqual(expired.attachments, []);
});

test("institution groups only affect matching regions and filtering never leaves unsupported connections", () => {
  const china = renderToStaticMarkup(createElement(KnowledgeLibrary, { policies, selected: "中国", systems }));
  assert.ok(china.includes('id="system-cn-sse-system"') && china.includes("发布方配套文件"));
  assert.ok(china.includes('name="knowledge-institution"') && china.includes("主板第4号") && china.includes("科创板第13号"));
  const global = renderToStaticMarkup(createElement(KnowledgeLibrary, { policies, selected: "全球", systems }));
  assert.ok(!global.includes('name="knowledge-institution"'));
  assert.equal([...global.matchAll(/id="policy-/g)].length, 6);
  const hongkong = renderToStaticMarkup(createElement(KnowledgeLibrary, { policies, selected: "中国香港", systems }));
  assert.ok(hongkong.includes('id="system-hk-hkex-system"') && !hongkong.includes('id="system-cn-sse-system"'));
});

test("the reviewed SSE rule attachment has a usable download link in both card presentations", () => {
  const rule = policies.find((p) => p.id === "cn-sse-sustainability-rule-14")!;
  const url = "https://www.sse.com.cn/lawandrules/sselawsrules2025/stocks/mainipo/c/10779150/files/428e7f14e15e4b42ae71a5bb01647460.docx";
  assert.equal(rule.attachments?.[0].sourceUrl, url);
  assert.equal(rule.attachments?.[0].sourcePageUrl, rule.sourceUrl);
  for (const showAttachments of [false, true]) {
    const html = renderToStaticMarkup(createElement(KnowledgePolicyCard, { item: rule, showAttachments }));
    assert.ok(html.includes(`href="${url}"`) && html.includes("（DOCX）"));
    assert.ok(!html.includes("下载该页附件428e7f14"));
  }
});
