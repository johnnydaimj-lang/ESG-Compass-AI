import assert from "node:assert/strict";
import test from "node:test";
import type { ContentItem } from "../lib/contracts/content";
import { auditSnapshot, blindInput, caseInputHash, evaluate, hashValue, snapshotPredictions, validateDataset,
  type EvaluationCase, type EvaluationDataset, type PredictionBundle } from "../lib/evaluation/quality";
import { preannotate } from "../lib/evaluation/preannotate";

function entry(id: string): EvaluationCase {
  const content: ContentItem = {
    id, title: "企业公布供应链减排执行进展", summary: "企业列出供应商覆盖范围、已实施的节能投资与核验安排，为同行检查采购和披露流程提供依据。",
    contentType: "行业", region: "全球", publishedAt: "2026-11-20T00:00:00Z", importanceLevel: "中",
    sourceName: "测试来源", sourceUrl: `https://example.com/${id}`, articleUrl: `https://example.com/${id}`, esgTopic: "气候",
    recommended: true, pipeline: { score: 80, scoreThreshold: 75, scorePass: true, sourceTier: "T2", storyId: `story-${id}`, heat: 0, tags: [], pipelineVersion: "test" },
  };
  return { id, kind: "selection", split: "holdout", stratum: "test", samplingNote: "test fixture",
    materials: [{ content, hash: hashValue(content), samplingGroup: `matter-${id}` }],
    review: { status: "pending", reviewer: null, reviewedAt: null, evidence: [], matterIds: [], reason: "", expected: null } };
}
function dataset(...cases: EvaluationCase[]): EvaluationDataset {
  return { version: 1, datasetId: "test", publicationHash: "snapshot-hash", generatedAt: "2026-11-28T00:00:00Z", cases };
}
function reviewed(e: EvaluationCase, expected = { feed: true, curated: true }): EvaluationCase {
  e.review = { status: "reviewed", reviewer: "Domain reviewer", reviewedAt: "2026-11-28T00:00:00Z",
    evidence: [{ url: e.materials[0].content.articleUrl!, locator: "第2段列明执行范围与具体投资" }],
    matterIds: [`verified-${e.id}`], reason: "The execution facts meet the documented editorial criteria.", expected };
  return e;
}

test("unreviewed snapshot scores never become gold or perfect accuracy", () => {
  const d = dataset(entry("one"));
  const report = evaluate(d, snapshotPredictions(d), "holdout");
  assert.equal(report.status, "not_measurable_without_review");
  assert.equal(report.curated.support, 0);
  assert.equal(report.curated.precision, null);
  assert.equal(report.curated.recall, null);
  assert.equal(report.relation.accuracy, null);
});

test("new source material without a frozen score is unavailable, not an invented historical prediction", () => {
  const e = entry("external");
  delete e.materials[0].content.pipeline;
  e.materials[0].hash = hashValue(e.materials[0].content);
  const d = dataset(e), bundle = snapshotPredictions(d);
  assert.equal(bundle.predictions[0].error, "not_scored_in_publication_snapshot");
  assert.equal(bundle.predictions[0].curated, undefined);
  assert.equal(evaluate(d, bundle, "holdout").counts.unavailablePredictions, 1);
});

test("model inputs exclude gold, sampling heuristics, prior scores and story answers", () => {
  const e = reviewed(entry("one"));
  e.materials[0].content.recommendReason = "old model reasoning";
  const input = blindInput(e);
  const serialized = JSON.stringify(input);
  for (const key of ["review", "samplingGroup", "stratum", "recommended", "recommendReason", "pipeline", "storyId", "score"]) assert.equal(serialized.includes(`"${key}"`), false);
  assert.equal(input.materials[0].title, e.materials[0].content.title);
});

test("draft annotations stay pending and do not adopt existing high scores as editorial labels", () => {
  const e = entry("one"), before = JSON.stringify(e.review);
  const first = preannotate(e);
  e.materials[0].content.pipeline!.score = 10;
  e.materials[0].content.recommended = false;
  const second = preannotate(e);
  assert.equal(first.suggestedDisposition, second.suggestedDisposition);
  assert.deepEqual(first.flags, second.flags);
  assert.equal(first.suggestedCurated, null);
  assert.equal(first.expected, null);
  assert.equal(JSON.stringify(e.review), before);
  assert.equal(first.status, "pending_review");
});

test("missing and failed predictions count against recall, without deleting reviewed positives", () => {
  const a = reviewed(entry("one")), b = reviewed(entry("two")), c = reviewed(entry("three"), { feed: true, curated: false });
  const d = dataset(a, b, c);
  const predictions: PredictionBundle = { version: 1, datasetId: "test", runId: "candidate", method: "fixture", predictions: [
    { caseId: a.id, inputHash: caseInputHash(a), feed: true, curated: true },
    { caseId: b.id, inputHash: caseInputHash(b), error: "HTTP failure" },
  ] };
  const report = evaluate(d, predictions, "holdout");
  assert.equal(report.curated.support, 3);
  assert.equal(report.curated.recall, 0.5);
  assert.equal(report.counts.unavailablePredictions, 2);
  assert.equal(report.errors.length, 2);
});

test("review requires evidence, a reason and a valid label instead of copied scores", () => {
  const e = reviewed(entry("one"));
  e.review.evidence = [];
  assert.throws(() => validateDataset(dataset(e)), /evidence/);
  const unreviewed = entry("two");
  unreviewed.review.expected = { feed: true, curated: true };
  assert.throws(() => validateDataset(dataset(unreviewed)), /Unreviewed gold/);
  const invalid = reviewed(entry("three"), { feed: false, curated: true });
  assert.throws(() => validateDataset(dataset(invalid)), /gold label/);
});

test("confirmed matter identity and provisional groups cannot leak across splits", () => {
  const a = reviewed(entry("one")), b = reviewed(entry("two"));
  a.split = "development";
  a.review.matterIds = b.review.matterIds = ["same-policy"];
  assert.throws(() => validateDataset(dataset(a, b)), /Split leakage/);
  a.review.status = b.review.status = "pending";
  a.review.expected = b.review.expected = null;
  a.materials[0].samplingGroup = b.materials[0].samplingGroup = "same-story";
  assert.throws(() => validateDataset(dataset(a, b)), /Split leakage/);
});

test("material tampering, stale candidate inputs and duplicate prediction IDs fail validation", () => {
  const d = dataset(entry("one"));
  const p = snapshotPredictions(d);
  p.predictions[0].inputHash = "old-revision";
  assert.throws(() => evaluate(d, p, "holdout"), /revision/);
  const valid = snapshotPredictions(d);
  valid.predictions.push(valid.predictions[0]);
  assert.throws(() => evaluate(d, valid, "holdout"), /revision/);
  d.cases[0].materials[0].content.title = "changed after freezing";
  assert.throws(() => validateDataset(d), /revision/);
});

test("a shared cluster cannot impersonate a confirmed progress relationship", () => {
  const a = entry("one"), b = entry("two");
  b.materials[0].content.pipeline!.storyId = a.materials[0].content.pipeline!.storyId;
  b.materials[0].hash = hashValue(b.materials[0].content);
  a.kind = "relation";
  a.materials.push(b.materials[0]);
  reviewed(a);
  a.review.evidence.push({ url: b.materials[0].content.articleUrl!, locator: "第二材料的阶段与事实依据" });
  a.review.expected = { relation: "progress" };
  const d = dataset(a), p = snapshotPredictions(d);
  assert.equal(p.predictions[0].relation, "same_story_unresolved");
  const report = evaluate(d, p, "holdout");
  assert.equal(report.relation.accuracy, 0);
  assert.equal(report.relation.unresolved, 1);
  assert.equal(report.relation.typedPrecision, null);
  assert.equal(report.relation.typedRecall, 0);
});

test("snapshot rule audit flags hidden curated items without claiming editorial precision", () => {
  const e = entry("one");
  e.materials[0].content.pipeline!.scoreStatus = "unavailable";
  const audit = auditSnapshot([e.materials[0].content]);
  assert.deepEqual(audit.storedCuratedNotVisibleIds, ["one"]);
  assert.equal(audit.curatedVisible, 0);
});
