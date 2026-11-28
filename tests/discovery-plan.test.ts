import assert from "node:assert/strict";
import test from "node:test";
import { compileDiscoveryDraft, type DiscoveryDraftPlan } from "../lib/discovery/task-plan";

function plan(): DiscoveryDraftPlan {
  return { version: 1, tasks: [{ id: "operating-impact", topic: "气候经营影响", provider: "google-news-rss", enabled: false,
    reviewStatus: "draft", cadence: "daily", lookbackDays: 30, maxCandidates: 20, maxEvidenceFetches: 5, paidBudget: 0,
    queries: [{ locale: "en-US", text: 'flood factory shutdown' }, { locale: "zh-CN", text: "洪水 工厂 停产" }], evidenceRequirements: ["原始事实、日期和具体业务影响"] }] };
}
test("preview emits fixed Google URLs with a shared cap, without enabling or mutating tasks", () => {
  const p = plan(), before = JSON.stringify(p), [result] = compileDiscoveryDraft(p);
  assert.equal(JSON.stringify(p), before);
  assert.equal(result.status, "draft_not_scheduled");
  assert.deepEqual(result.sharedTaskCaps, { candidates: 20, evidenceFetches: 5 });
  const english = new URL(result.queries[0].url), chinese = new URL(result.queries[1].url);
  assert.equal(english.hostname, "news.google.com");
  assert.equal(english.searchParams.get("q"), "flood factory shutdown when:30d");
  assert.equal(chinese.searchParams.get("ceid"), "CN:zh-Hans");
});
test("enabling, widened caps, paid channels and unsupported threshold knobs fail closed", () => {
  for (const edit of [{ enabled: true }, { maxCandidates: 21 }, { maxEvidenceFetches: 6 }, { lookbackDays: 365 },
    { maxCandidates: 0 }, { paidBudget: 1 }, { provider: "paid-search" }, { scoreThreshold: 1 }, { id: undefined }]) {
    const p = plan(); Object.assign(p.tasks[0], edit);
    assert.throws(() => compileDiscoveryDraft(p));
  }
});
test("query windows cannot override task limits and locale/prototype names are rejected", () => {
  const p = plan(); p.tasks[0].queries[0].text += " when:365d";
  assert.throws(() => compileDiscoveryDraft(p), /query/);
  const bad = plan(); Object.assign(bad.tasks[0].queries[0], { locale: "__proto__" });
  assert.throws(() => compileDiscoveryDraft(bad), /query/);
  const duplicate = plan(); duplicate.tasks.push(duplicate.tasks[0]);
  assert.throws(() => compileDiscoveryDraft(duplicate), /task/);
});
