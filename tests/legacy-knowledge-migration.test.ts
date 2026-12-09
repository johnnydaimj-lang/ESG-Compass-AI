import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { knowledgeRegionCount, knowledgeStatus, resolveKnowledgeEvidence } from "../lib/knowledge-policy";
import { knowledgeTimeline, selectKnowledgePolicies } from "../lib/knowledge-browser";
import WorldMapSection from "../components/WorldMapSection";
import KnowledgeLibrary from "../components/KnowledgeLibrary";
import { getAllZones } from "../lib/zones-store";

const data = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
const audit = JSON.parse(readFileSync("data/research/legacy-knowledge-link-audit.json", "utf8"));
const resolve = (zone: string) => resolveKnowledgeEvidence(data, zone, "2026-12-09").policies;

test("every old link placement has an explicit disposition and migrated evidence resolves in its topic", () => {
  const zones = getAllZones();
  const placements = zones.flatMap((zone) => (zone.regions || []).flatMap((region) => (region.regulations || []).flatMap((rule) => rule.documents || []).map((doc) => ({ zoneId: zone.id, url: doc.sourceUrl }))));
  assert.equal(placements.length, 57);
  assert.equal(audit.entries.length, new Set(placements.map((item: any) => item.url)).size);
  assert.equal(audit.entries.reduce((n: number, entry: any) => n + entry.placements.length, 0), placements.length);
  for (const placement of placements) assert.ok(audit.entries.some((entry: any) => entry.sourceUrl === placement.url && entry.placements.some((item: any) => item.zoneId === placement.zoneId)));
  const migrated = audit.entries.filter((entry: any) => entry.disposition === "migrated");
  assert.equal(migrated.length, 10);
  for (const entry of migrated) for (const placement of entry.placements) {
    assert.ok(resolve(placement.zoneId).some((item) => item.id === entry.evidenceId && item.sourceUrl === entry.targetSourceUrl));
  }
  for (const zone of zones) assert.ok(resolve(zone.id).every((item) => !item.sourceUrl.includes("google.com/search")));
});

test("global reference guidance does not become local law, jurisdiction coverage or invented progress", () => {
  const nature = resolve("biodiversity").filter((item) => item.region === "全球");
  assert.equal(nature.length, 9);
  assert.equal(knowledgeRegionCount(nature), 0);
  assert.ok(nature.every((item) => item.countryIds.length === 0 && knowledgeStatus(item) === "全球参考框架 / 工具"));
  assert.deepEqual(knowledgeTimeline(nature), []);
  for (const region of ["法国", "中国大陆", "中国香港", "中国澳门", "中国台湾"]) assert.deepEqual(selectKnowledgePolicies(nature, region), []);
  assert.equal(selectKnowledgePolicies(nature, "全球").length, 9);
  const template = nature[0];
  for (const patch of [{ status: "current" }, { region: "英国" }, { documentKind: "法规原文" }, { countryIds: ["fr"] }]) {
    assert.deepEqual(resolveKnowledgeEvidence({ version: 1, policies: [{ ...template, ...patch }], trends: [] }, "biodiversity", "2026-12-02").policies, []);
  }
  assert.equal(knowledgeRegionCount(resolve("esg-disclosure")), 18);
  assert.equal(resolve("sustainable-supply-chain").find((item) => item.id === "uk-modern-slavery-section54")?.status, "current");
});

test("current UI exposes migrated cards without the old link dump or false country coverage", () => {
  const oldRegions = [{ name: "欧盟", regulations: [{ documents: [{ title: "尚未核实的旧资料", sourceUrl: "https://example.com/stale" }] }] }];
  const policies = resolve("biodiversity");
  const html = renderToStaticMarkup(createElement("div", null,
    createElement(WorldMapSection, { regions: oldRegions, zoneName: "生物多样性", policies, selected: "全球", onRegionChange: () => {} }),
    createElement(KnowledgeLibrary, { policies, selected: "全球" }),
  ));
  assert.ok(html.includes("TNFD自然相关披露建议"));
  assert.ok(html.includes("已核对 8 个国家 / 地区 · 21 项资料"));
  assert.ok(!html.includes("早期收集的资料链接"));
  assert.ok(html.includes("第2号——生物多样性") && html.includes("草案 / 拟议"));
  assert.ok(!html.includes("尚未核实的旧资料") && !html.includes("https://example.com/stale"));
});
