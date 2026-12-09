import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolveKnowledgeEvidence } from "../lib/knowledge-policy";
import { resolveRegionalInsights, selectRegionalInsights } from "../lib/knowledge-regional-insights";
import { selectKnowledgePolicies } from "../lib/knowledge-browser";
import { countryIdForRegion } from "../lib/world-regions";

const raw = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
const asOf = "2026-12-09";
const policies = resolveKnowledgeEvidence(raw, "esg-disclosure", asOf).policies;
const insights = resolveRegionalInsights(raw, "esg-disclosure", policies, asOf);

test("regional editorial content has same-region, current-topic, fresh reviewed evidence", () => {
  assert.equal(insights.length, 22);
  const inventoryAsOf = "2026-12-10";
  for (const item of raw.regionalInsights) for (const zone of item.zoneIds) {
    const references = resolveKnowledgeEvidence(raw, zone, inventoryAsOf).policies;
    assert.ok(resolveRegionalInsights(raw, zone, references, inventoryAsOf).some((resolved) => resolved.id === item.id), item.id);
  }
  const au = selectRegionalInsights(insights, "澳大利亚");
  assert.equal(au.length, 1);
  assert.deepEqual(au[0].evidenceIds, ["au-climate-reporting-cohorts"]);
  assert.ok(!au[0].summary.includes("香港"));
  assert.equal(selectRegionalInsights(insights, "中国").length, 4);
  for (const market of ["新加坡", "英国", "美国", "韩国", "欧盟"]) {
    assert.equal(selectRegionalInsights(insights, market).length, 2);
  }
  assert.equal(selectRegionalInsights(insights, "中国香港").length, 1);
  assert.deepEqual(selectRegionalInsights(insights, "法国"), []);
  assert.ok(selectKnowledgePolicies(policies, "法国", countryIdForRegion("法国")).some((policy) => policy.region === "欧盟"));
});

test("cross-region, future, invalid or refreshed evidence cannot support a local interpretation", () => {
  const au = insights.find((item) => item.region === "澳大利亚")!;
  for (const patch of [{ region: "法国" }, { reviewedOn: "2026-12-10" }, { reviewedOn: "2026-02-30" }, { evidenceIds: ["au-climate-reporting-cohorts", "hk-climate-reporting-phases"] }, { evidenceIds: ["missing"] }]) {
    assert.deepEqual(resolveRegionalInsights({ regionalInsights: [{ ...au, ...patch }] }, "esg-disclosure", policies, asOf), []);
  }
  const expired = resolveKnowledgeEvidence(raw, "esg-disclosure", "2027-03-01").policies;
  assert.deepEqual(resolveRegionalInsights(raw, "esg-disclosure", expired, "2027-03-01"), []);
  const refreshed = policies.map((policy) => policy.id === au.evidenceIds[0] ? { ...policy, reviewedOn: "2026-12-04" } : policy);
  assert.deepEqual(resolveRegionalInsights({ regionalInsights: [au] }, "esg-disclosure", refreshed, "2026-12-04"), []);
  assert.deepEqual(resolveRegionalInsights(raw, "esg-disclosure", policies, "invalid"), []);
  assert.deepEqual(resolveRegionalInsights(raw, "biodiversity", policies, asOf), []);
});
