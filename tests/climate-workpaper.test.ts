import assert from "node:assert/strict";
import test from "node:test";
import { buildClimateWorkpaper, EMPTY_WORKPAPER, workpaperCsv, workpaperMarkdown, type WorkpaperContext } from "../lib/climate-workpaper";

const context: WorkpaperContext = { family: "ipcc", scenarioId: "ssp245", horizon: "2041–2060", risk: "高温", latitude: 31.23, longitude: 121.47 };
test("empty qualitative drafts retain unknowns and cannot acquire model losses or corporate facts", () => {
  const paper = buildClimateWorkpaper(EMPTY_WORKPAPER, context);
  assert.equal(paper.status, "draft_unreviewed");
  assert.equal(paper.boundary.entity, "待补充");
  assert.equal(paper.rows[2].statement, "待补充");
  assert.equal(paper.rows[2].status, "待确认");
  assert.ok(paper.gaps.includes("待补充：报告主体"));
  assert.equal(paper.mode, "qualitative_only");
  assert.ok(!("annualExpectedLoss" in paper) && !("operations" in paper));
});
test("user-supplied measures and sources remain attributed and unverified in every export", () => {
  const paper = buildClimateWorkpaper({ ...EMPTY_WORKPAPER, entity: "测试企业", response: "拟增设备用冷却", responseStatus: "planned", responseEvidence: "内部计划第3页，2026-11-30" }, context);
  assert.equal(paper.rows[2].status, "企业填报的计划");
  assert.equal(paper.evidence[3].role, "user_supplied_unverified");
  for (const exported of [workpaperMarkdown(paper), workpaperCsv(paper), JSON.stringify(paper)]) {
    assert.ok(exported.includes("enterprise-response") && exported.includes("内部计划第3页"));
    assert.ok(exported.includes("企业填报的计划"));
    assert.ok(!exported.includes("已实现"));
  }
});
test("switching scenario changes provenance and preserves enterprise input without inheriting review", () => {
  const first = buildClimateWorkpaper(EMPTY_WORKPAPER, context);
  const next = buildClimateWorkpaper(EMPTY_WORKPAPER, { ...context, family: "iea", scenarioId: "nze", horizon: "2050" });
  assert.notEqual(next.context.source, first.context.source);
  assert.equal(next.context.scenario, "NZE 净零2050");
  assert.equal(next.status, "draft_unreviewed");
  assert.deepEqual(next.input, first.input);
  assert.throws(() => buildClimateWorkpaper(EMPTY_WORKPAPER, { ...context, family: "iea" }));
  assert.throws(() => buildClimateWorkpaper(EMPTY_WORKPAPER, { ...context, latitude: NaN }));
});
test("CSV protects formula prefixes, quotes and multiline evidence while retaining the draft gaps", () => {
  for (const payload of ['=HYPERLINK("https://example.com")', ' \t+1', '@SUM(1)', '\r-1']) {
    const paper = buildClimateWorkpaper({ ...EMPTY_WORKPAPER, entity: payload, impactEvidence: '原文,"第2页"\n待核' }, context);
    const csv = workpaperCsv(paper);
    assert.ok(csv.startsWith('\uFEFF"主体"'));
    assert.ok(csv.includes(`"'${payload.trim().replace(/"/g, '""')}"`));
    assert.ok(csv.includes('原文,""第2页""\n待核'));
    assert.ok(csv.includes("重要性、可能性、影响程度"));
  }
});
