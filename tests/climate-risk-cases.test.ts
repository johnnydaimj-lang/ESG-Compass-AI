import assert from "node:assert/strict";
import test from "node:test";
import {
  CLIMATE_RISK_CASES,
  sortClimateRiskCases,
  formatClimateCaseDate,
  type ClimateCaseRisk,
  type ClimateRiskCase,
} from "../lib/climate-risk-cases";
import { COMPANY_CLIMATE_CASE_EXPANSION } from "../lib/company-climate-case-expansion";
import { isCompanyLearning } from "../lib/company-learning";

test("expanded cases preserve evidence, conditional learning and coarse date precision", () => {
  for (const item of COMPANY_CLIMATE_CASE_EXPANSION) {
    assert.ok(item.sourceLocator && item.verifiedAt && item.status && item.disclosedAt);
    assert.ok(isCompanyLearning(item.learning));
    assert.ok(item.occurredAt <= item.disclosedAt!);
  }
  const quarterly = COMPANY_CLIMATE_CASE_EXPANSION.find((item) => item.datePrecision === "quarter")!;
  assert.equal(formatClimateCaseDate(quarterly), "2023年第3季度");
  assert.equal(sortClimateRiskCases(COMPANY_CLIMATE_CASE_EXPANSION, null, "latest", new Date("2026-11-29")).length, 6);
});

test("case evidence does not force wildfire into heat or hurricanes into sea-level rise", () => {
  assert.ok(CLIMATE_RISK_CASES.every((item) => item.href.startsWith("https://") && item.evidenceLabel.length > 0));
  const fires = CLIMATE_RISK_CASES.filter((item) => item.id.includes("wildfire"));
  assert.ok(fires.every((item) => item.riskKeys.includes("wildfire") && !item.riskKeys.includes("heat")));
  assert.ok(!CLIMATE_RISK_CASES.find((item) => item.id === "hci-hurricanes-2024")?.riskKeys.includes("sea"));
});

test("case selection excludes out-of-window and future events using an injected clock", () => {
  const fixtures = ["2021-11-17", "2021-11-18", "2026-11-18", "2026-11-19"].map((date) => ({ ...CLIMATE_RISK_CASES[0], occurredAt: date, riskKeys: ["heat"] as ClimateCaseRisk[] }));
  assert.deepEqual(sortClimateRiskCases(fixtures, "heat", "latest", new Date("2026-11-18T12:00:00Z")).map((item) => item.occurredAt), ["2026-11-18", "2021-11-18"]);
});

test("case sorting keeps relevance, impact and time as separate choices", () => {
  const fixtures: ClimateRiskCase[] = [
    { ...CLIMATE_RISK_CASES[0], id: "older-relevant", riskKeys: ["heat"], relevanceScore: 99, impactLevel: 3, occurredAt: "2023-01-01" },
    { ...CLIMATE_RISK_CASES[0], id: "newer-impactful", riskKeys: ["heat"], relevanceScore: 90, impactLevel: 5, occurredAt: "2025-01-01" },
  ];

  const now = new Date("2026-11-18T00:00:00Z");
  assert.equal(sortClimateRiskCases(fixtures, "heat", "relevance", now)[0].id, "older-relevant");
  assert.equal(sortClimateRiskCases(fixtures, "heat", "impact", now)[0].id, "newer-impactful");
  assert.equal(sortClimateRiskCases(fixtures, "heat", "latest", now)[0].id, "newer-impactful");
});

test("all-risk browsing includes multi-factor cases without forcing a hazard label", () => {
  const now = new Date("2026-12-09T00:00:00Z");
  const all = sortClimateRiskCases(CLIMATE_RISK_CASES, null, "latest", now);
  assert.equal(all.length, CLIMATE_RISK_CASES.length);
  assert.equal(new Set(all.map((item) => item.id)).size, all.length);
  assert.ok(all.some((item) => item.id === "orsted-us-offshore-impairment-2023"));
  const heat = sortClimateRiskCases(CLIMATE_RISK_CASES, "heat", "relevance", now);
  assert.ok(heat.some((item) => item.company === "EDF"));
  assert.ok(!heat.some((item) => item.id === "pfizer-rocky-mount-tornado-2023"));
  const storms = sortClimateRiskCases(CLIMATE_RISK_CASES, "storm", "latest", now);
  assert.ok(storms.some((item) => item.company === "Pfizer"));
  assert.ok(!sortClimateRiskCases(CLIMATE_RISK_CASES, "rain", "latest", now).some((item) => item.company === "Pfizer"));
});

test("weekly evidence distinguishes actual yard delays from recovery assumptions and revises an existing disaster", () => {
  const yard = CLIMATE_RISK_CASES.find((item) => item.id === "stg-compton-yard-flood-2026")!;
  assert.equal(yard.occurredAt, "2026-12-02");
  assert.equal(yard.disclosedAt, "2026-12-02");
  assert.match(yard.status!, /获确认日/);
  assert.match(yard.impactLabel, /未披露/);
  assert.ok(!sortClimateRiskCases(CLIMATE_RISK_CASES, null, "latest", new Date("2026-12-01")).some((item) => item.id === yard.id));
  const mine = CLIMATE_RISK_CASES.filter((item) => item.id === "sibanye-stillwater-flood-2022");
  assert.equal(mine.length, 1);
  assert.equal(mine[0].occurredAt, "2022-06-13");
  assert.equal(mine[0].disclosedAt, "2022-11-03");
  assert.match(mine[0].impactLabel, /七周/);
  assert.match(mine[0].status!, /非货币损失/);
});
