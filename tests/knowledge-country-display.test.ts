import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import world from "../data/world-map-asset.json";
import { CHINA_MAP_IDS, CHINA_REGIONS, countryLabel, mapRegionForCountry, regionCountryIds, regionDisplayName } from "../lib/world-regions";
import { resolveKnowledgeEvidence, knowledgeRegionCount } from "../lib/knowledge-policy";
import { selectKnowledgePolicies } from "../lib/knowledge-browser";
import WorldMapSection from "../components/WorldMapSection";

const data = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
const policies = resolveKnowledgeEvidence(data, "esg-disclosure", "2026-12-08").policies;

test("every map shape has a Chinese label, including non-ISO island identifiers", () => {
  for (const id of world.countryIds) {
    const name = countryLabel(id);
    assert.ok(/[\p{Script=Han}]/u.test(name) && !/[A-Za-z]/.test(name), `${id}: ${name}`);
    assert.notEqual(name, "未命名地区");
  }
  assert.equal(countryLabel("go"), "格洛里厄斯群岛");
  assert.equal(countryLabel("ju"), "新胡安岛");
});

test("China navigation groups geometry and evidence while preserving document applicability", () => {
  assert.deepEqual(regionCountryIds("中国"), [...CHINA_MAP_IDS]);
  for (const id of CHINA_MAP_IDS) {
    assert.equal(countryLabel(id), "中国");
    assert.equal(mapRegionForCountry(id, [...CHINA_REGIONS]), "中国");
  }
  for (const region of CHINA_REGIONS) assert.equal(regionDisplayName(region), "中国");
  const grouped = selectKnowledgePolicies(policies, "中国", "cn");
  assert.equal(grouped.length, 19);
  assert.deepEqual(new Set(grouped.map((item) => item.region)), new Set(["中国大陆", "中国香港", "中国台湾"]));
  assert.equal(knowledgeRegionCount(grouped), 1);
  assert.equal(knowledgeRegionCount(policies), 18);
  assert.equal(selectKnowledgePolicies(policies, "中国香港", "hk").length, 1);
  assert.equal(selectKnowledgePolicies(policies, "中国澳门", "mo").length, 0);
  const invalid = { ...grouped[0], id: "mismatched", region: "中国香港", countryIds: ["cn"] };
  assert.ok(!selectKnowledgePolicies([invalid], "中国", "cn").length);
});

test("map has one China control containing each of its four shapes exactly once", () => {
  const html = renderToStaticMarkup(createElement(WorldMapSection, { regions: [], zoneName: "ESG信息披露", policies, selected: "全球", onRegionChange: () => {} }));
  assert.equal([...html.matchAll(/data-map-country="cn"/g)].length, 1);
  assert.equal([...html.matchAll(/data-map-country="(?:hk|mo|tw)"/g)].length, 0);
  assert.equal([...html.matchAll(/<option>中国<\/option>/g)].length, 1);
  for (const name of CHINA_REGIONS) assert.ok(!html.includes(`<option>${name}</option>`));
  const china = html.match(/<g[^>]*data-map-country="cn"[^>]*>(.*?)<\/g>/s)![1];
  for (const id of CHINA_MAP_IDS) {
    assert.ok(china.includes(`#country-${id}`));
    assert.equal(html.split(`#country-${id}"`).length - 1, 1);
  }
  assert.equal([...html.matchAll(/<use /g)].length, 256);
  assert.equal([...html.matchAll(/data-map-country=/g)].length, 253);
});
