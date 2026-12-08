import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CHINA_REGIONS, countryLabel, normalizeRegion, regionCountryIds } from "../lib/world-regions";
import { resolveKnowledgeEvidence } from "../lib/knowledge-policy";
import { knowledgeTimeline, selectKnowledgePolicies } from "../lib/knowledge-browser";
import WorldMapSection from "../components/WorldMapSection";
import KnowledgeLibrary from "../components/KnowledgeLibrary";

const evidence = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
const { policies } = resolveKnowledgeEvidence(evidence, "esg-disclosure", "2026-12-08");

test("Chinese document jurisdictions retain canonical labels while map labels unify", () => {
  for (const [id, name] of [["cn", "中国大陆"], ["hk", "中国香港"], ["mo", "中国澳门"], ["tw", "中国台湾"]]) {
    assert.equal(countryLabel(id), "中国");
    assert.deepEqual(regionCountryIds(name), [id]);
  }
  for (const [raw, name] of [["中国", "中国大陆"], ["香港", "中国香港"], ["澳門", "中国澳门"], ["澳门特别行政区", "中国澳门"], ["台灣", "中国台湾"]]) assert.equal(normalizeRegion(raw), name);
  assert.equal(normalizeRegion("中国大陆/中国香港"), "中国大陆/中国香港");
  assert.equal(normalizeRegion("印度尼西亚"), "印度尼西亚");
});

test("mismatched or mixed Chinese jurisdiction metadata fails closed", () => {
  const template = evidence.policies.find((item: { region: string }) => item.region === "中国大陆");
  for (const [region, countryIds] of [["中国大陆", ["hk"]], ["中国香港", ["cn"]], ["中国澳门", ["cn"]], ["中国台湾", ["cn", "tw"]], ["中国大陆/中国香港", ["cn", "hk"]], ["英国", ["cn"]]] as const) {
    const result = resolveKnowledgeEvidence({ version: 1, policies: [{ ...template, region, countryIds }], trends: [] }, "esg-disclosure", "2026-12-02");
    assert.deepEqual(result.policies, []);
  }
});

test("local policies never bleed across the four Chinese jurisdictions", () => {
  const expected = new Map([["中国大陆", "cn"], ["中国香港", "hk"], ["中国澳门", "mo"], ["中国台湾", "tw"]]);
  for (const [region, code] of expected) {
    const selected = selectKnowledgePolicies(policies, region, code);
    assert.ok(selected.every((item) => item.region === region && item.countryIds.length === 1 && item.countryIds[0] === code));
  }
  assert.equal(selectKnowledgePolicies(policies, "中国澳门", "mo").length, 0);
  assert.equal(selectKnowledgePolicies(policies, "中国大陆", "cn").length, 17);
  assert.equal(selectKnowledgePolicies(policies, "中国台湾", "tw").length, 1);
  assert.ok(selectKnowledgePolicies(policies, "法国", "fr").some((item) => item.region === "欧盟"));
});

test("timeline uses exact reviewed events, deduplicates publication and never adds deadlines", () => {
  const nz = policies.find((item) => item.id === "nz-cs1-amendment-2026")!;
  const timeline = knowledgeTimeline([nz]);
  assert.deepEqual(timeline.map((entry) => entry.date), ["2026-11-02", "2026-07-29"]);
  assert.ok(!timeline.some((entry) => ["2026-12-01", "2027-01-01"].includes(entry.date)));
  const taiwan = policies.find((item) => item.id.startsWith("tw-"))!;
  assert.equal(taiwan.publishedOn, undefined);
  assert.equal(knowledgeTimeline([taiwan])[0].label, "规则修订");
  const undated = { ...taiwan, evolution: [], publishedOn: undefined };
  assert.deepEqual(knowledgeTimeline([undated]), []);
  const sameDaySteps = { ...nz, publishedOn: "2026-11-02", evolution: nz.evolution!.map((step) => ({ ...step, occurredOn: "2026-11-02", sourceUrl: nz.sourceUrl })) };
  assert.equal(knowledgeTimeline([sameDaySteps]).length, 2, "distinct reviewed stages on one day are not the same event");
});

test("new evidence is reviewed in full, correctly versioned and stays outside unrelated topics", () => {
  assert.equal(policies.length, evidence.policies.filter((item: { zoneId: string; additionalZoneIds?: string[]; reviewedOn: string }) =>
    item.reviewedOn <= "2026-12-08" && (item.zoneId === "esg-disclosure" || item.additionalZoneIds?.includes("esg-disclosure"))).length);
  assert.equal(policies.length, 48);
  assert.equal(resolveKnowledgeEvidence(evidence, "climate-risk", "2026-12-08").policies.length, 11);
  assert.equal(resolveKnowledgeEvidence(evidence, "biodiversity", "2026-12-07").policies.length, 4);
  const uk = policies.find((item) => item.id === "uk-fca-ps26-19-uk-srs")!;
  assert.equal(uk.status, "adopted_future");
  assert.equal(uk.applicationStartsOn, "2027-01-01");
  assert.equal(resolveKnowledgeEvidence(evidence, "esg-disclosure", "2027-01-01").policies.find((item) => item.id === uk.id)!.fresh, false);
});

test("new historical evidence covers all knowledge zones and separates release from application", () => {
  const asOf = "2026-12-07";
  for (const zone of ["esg-disclosure", "climate-risk", "sustainable-supply-chain", "labor-human-rights",
    "green-finance", "biodiversity", "esg-rating", "circular-economy", "esg-events"]) {
    const dated = knowledgeTimeline(resolveKnowledgeEvidence(evidence, zone, asOf).policies);
    assert.ok(dated.some((item) => item.policy.reviewedOn === asOf), zone);
  }
  const current = resolveKnowledgeEvidence(evidence, "esg-disclosure", asOf).policies;
  for (const region of ["智利", "墨西哥", "肯尼亚"]) assert.ok(selectKnowledgePolicies(current, region).length);
  const chile = current.filter((item) => item.region === "智利");
  assert.deepEqual(knowledgeTimeline(chile).map((entry) => entry.date), ["2026-07-27", "2024-10-29"]);
  const ban = resolveKnowledgeEvidence(evidence, "labor-human-rights", asOf).policies.find((item) => item.id === "eu-forced-labour-2024-3015")!;
  assert.equal(ban.status, "adopted_future");
  assert.deepEqual(knowledgeTimeline([ban]).map((entry) => entry.date), ["2024-12-12"]);
});

test("map-first markup retains direct selection, accessible zoom controls and a separate library", () => {
  const html = renderToStaticMarkup(createElement(WorldMapSection, { regions: [], zoneName: "ESG 信息披露", policies, selected: "全球", onRegionChange: () => {} }));
  for (const region of CHINA_REGIONS) assert.ok(!html.includes(`<option>${region}</option>`));
  assert.equal([...html.matchAll(/<option>中国<\/option>/g)].length, 1);
  assert.ok(html.indexOf('aria-label="国家 / 地区"') < html.indexOf('aria-label="ESG 信息披露 全球资料覆盖地图"'));
  assert.ok(html.includes('aria-label="地图缩放"') && html.includes('aria-label="可缩放、可拖动的世界地图"'));
  assert.equal([...html.matchAll(/<use /g)].length, 256);
  assert.ok(Buffer.byteLength(html) < 200_000);
  const library = renderToStaticMarkup(createElement(KnowledgeLibrary, { policies, selected: "全球" }));
  assert.ok(library.includes('aria-label="资料显示方式"') && library.includes("时间线") && library.includes("资料状态"));
});
