import { createHash } from "node:crypto";
import type { ContentItem } from "../contracts/content";
import { isFeedEligible } from "../feed-policy";
import { CURATION_FLOOR } from "../pipeline/config";

export type Split = "development" | "holdout";
export type Relation = "same_occurrence" | "progress" | "interpretation" | "unrelated";
export interface Review {
  status: "pending" | "disputed" | "reviewed";
  reviewer: string | null;
  reviewedAt: string | null;
  evidence: { url: string; locator: string }[];
  matterIds: string[];
  reason: string;
  expected: { feed: boolean; curated: boolean } | { relation: Relation } | null;
}
export interface FrozenMaterial {
  samplingGroup: string;
  hash: string;
  content: ContentItem;
}
export interface EvaluationCase {
  id: string;
  kind: "selection" | "relation";
  split: Split;
  stratum: string;
  samplingNote: string;
  materials: FrozenMaterial[];
  review: Review;
}
export interface EvaluationDataset {
  version: 1;
  datasetId: string;
  publicationHash: string;
  generatedAt: string;
  cases: EvaluationCase[];
}
export interface Prediction {
  caseId: string;
  inputHash: string;
  feed?: boolean;
  curated?: boolean;
  relation?: Relation | "same_story_unresolved";
  error?: string;
}
export interface PredictionBundle {
  version: 1;
  datasetId: string;
  runId: string;
  method: string;
  predictions: Prediction[];
}

export function hashValue(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
export function caseInputHash(entry: EvaluationCase): string {
  return hashValue(entry.materials.map((material) => material.hash));
}
export function blindInput(entry: EvaluationCase) {
  return { caseId: entry.id, inputHash: caseInputHash(entry), kind: entry.kind,
    materials: entry.materials.map(({ content: c }) => ({
      id: c.id, title: c.title, summary: c.summary, body: c.body || "", titleZh: c.titleZh || "", summaryZh: c.summaryZh || "",
      contentType: c.contentType, region: c.region, publishedAt: c.publishedAt,
      sourceName: c.sourceName, sourceUrl: c.sourceUrl, articleUrl: c.articleUrl || "",
    })) };
}
function webUrl(value: unknown): boolean {
  try {
    const u = new URL(String(value));
    return /^https?:$/.test(u.protocol) && !u.username && !u.password;
  } catch { return false; }
}
const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const relations: Relation[] = ["same_occurrence", "progress", "interpretation", "unrelated"];

// Invalid or unreviewed labels must never silently become benchmark truth.
export function validateDataset(dataset: EvaluationDataset): void {
  if (dataset.version !== 1 || !text(dataset.datasetId) || !/^[a-zA-Z0-9_-]+$/.test(dataset.datasetId) || !text(dataset.publicationHash)
    || !Array.isArray(dataset.cases) || !dataset.cases.length) throw new Error("Invalid evaluation dataset");
  const ids = new Set<string>();
  const splits = new Map<string, Split>();
  const bind = (key: string, split: Split) => {
    if (splits.has(key) && splits.get(key) !== split) throw new Error(`Split leakage: ${key}`);
    splits.set(key, split);
  };
  for (const entry of dataset.cases) {
    if (!text(entry.id) || ids.has(entry.id)) throw new Error("Duplicate or missing case ID");
    ids.add(entry.id);
    if (!["development", "holdout"].includes(entry.split) || !["selection", "relation"].includes(entry.kind)
      || !text(entry.stratum) || !Array.isArray(entry.materials)
      || entry.materials.length !== (entry.kind === "selection" ? 1 : 2)
      || new Set(entry.materials.map((m) => m.content?.id)).size !== entry.materials.length) throw new Error(`Invalid case: ${entry.id}`);
    for (const material of entry.materials) {
      if (!material.content || !text(material.content.id) || !text(material.samplingGroup)
        || material.hash !== hashValue(material.content)) throw new Error(`Material revision mismatch: ${entry.id}`);
      bind(`material:${material.content.id}`, entry.split);
      bind(`sampling:${material.samplingGroup}`, entry.split);
    }
    const review = entry.review;
    if (!review || !["pending", "disputed", "reviewed"].includes(review.status)
      || !Array.isArray(review.evidence) || !Array.isArray(review.matterIds)) throw new Error(`Invalid review: ${entry.id}`);
    if (review.status !== "reviewed") {
      if (review.expected !== null) throw new Error(`Unreviewed gold label: ${entry.id}`);
      continue;
    }
    if (!text(review.reviewer) || /^(ai|model|llm|agent)$/i.test(review.reviewer.trim())
      || !text(review.reason) || !text(review.reviewedAt) || !Number.isFinite(Date.parse(review.reviewedAt))
      || review.evidence.length < entry.materials.length || !review.evidence.every((e) => webUrl(e.url) && text(e.locator))
      || !review.matterIds.length || !review.matterIds.every(text)) throw new Error(`Review evidence required: ${entry.id}`);
    for (const matterId of review.matterIds) bind(`reviewed:${matterId}`, entry.split);
    const expected = review.expected;
    if (!expected || (entry.kind === "selection"
      ? !("feed" in expected) || typeof expected.feed !== "boolean" || typeof expected.curated !== "boolean" || (expected.curated && !expected.feed)
      : !("relation" in expected) || !relations.includes(expected.relation))) throw new Error(`Invalid gold label: ${entry.id}`);
  }
}

export function snapshotPredictions(dataset: EvaluationDataset): PredictionBundle {
  validateDataset(dataset);
  return {
    version: 1, datasetId: dataset.datasetId, runId: "snapshot-replay", method: "frozen-publication-snapshot; no model calls",
    predictions: dataset.cases.map((entry) => {
      if (entry.materials.some((m) => !m.content.pipeline)) return { caseId: entry.id, inputHash: caseInputHash(entry), error: "not_scored_in_publication_snapshot" };
      const [left, right] = entry.materials.map((material) => material.content);
      if (entry.kind === "relation") return {
        caseId: entry.id, inputHash: caseInputHash(entry),
        relation: left.pipeline?.storyId && left.pipeline.storyId === right.pipeline?.storyId ? "same_story_unresolved" : "unrelated",
      };
      const feed = isFeedEligible(left);
      return { caseId: entry.id, inputHash: caseInputHash(entry), feed, curated: feed && left.recommended === true };
    }),
  };
}

function confusion(rows: { expected: boolean; predicted: boolean }[]) {
  const tp = rows.filter((r) => r.expected && r.predicted).length;
  const fp = rows.filter((r) => !r.expected && r.predicted).length;
  const fn = rows.filter((r) => r.expected && !r.predicted).length;
  const tn = rows.length - tp - fp - fn;
  return { support: rows.length, tp, fp, fn, tn, precision: tp + fp ? tp / (tp + fp) : null, recall: tp + fn ? tp / (tp + fn) : null };
}

export function evaluate(dataset: EvaluationDataset, bundle: PredictionBundle, split: Split) {
  validateDataset(dataset);
  if (bundle.version !== 1 || bundle.datasetId !== dataset.datasetId || !text(bundle.runId)
    || !text(bundle.method) || !Array.isArray(bundle.predictions)) throw new Error("Prediction dataset mismatch");
  const cases = new Map(dataset.cases.map((entry) => [entry.id, entry]));
  const predictions = new Map<string, Prediction>();
  for (const prediction of bundle.predictions) {
    const entry = cases.get(prediction.caseId);
    if (!entry || predictions.has(prediction.caseId) || prediction.inputHash !== caseInputHash(entry)) throw new Error("Prediction ID/revision mismatch");
    if (prediction.error !== undefined && !text(prediction.error)) throw new Error("Invalid prediction error");
    if (!prediction.error && (entry.kind === "selection"
      ? typeof prediction.feed !== "boolean" || typeof prediction.curated !== "boolean" || (prediction.curated && !prediction.feed)
      : ![...relations, "same_story_unresolved"].includes(prediction.relation || ""))) throw new Error("Invalid prediction decision");
    predictions.set(prediction.caseId, prediction);
  }
  const relevant = dataset.cases.filter((entry) => entry.split === split);
  const reviewed = relevant.filter((entry) => entry.review.status === "reviewed");
  const selection = reviewed.filter((entry) => entry.kind === "selection");
  const relation = reviewed.filter((entry) => entry.kind === "relation");
  const available = (entry: EvaluationCase) => {
    const p = predictions.get(entry.id);
    return p && !p.error ? p : undefined;
  };
  const metric = (field: "feed" | "curated") => confusion(selection.map((entry) => ({
    expected: (entry.review.expected as { feed: boolean; curated: boolean })[field], predicted: available(entry)?.[field] === true,
  })));
  const relationCorrect = relation.filter((entry) => available(entry)?.relation === (entry.review.expected as { relation: Relation }).relation).length;
  const positiveRelations = relation.filter((entry) => (entry.review.expected as { relation: Relation }).relation !== "unrelated");
  const confirmedPredictions = relation.filter((entry) => {
    const predicted = available(entry)?.relation;
    return predicted && predicted !== "unrelated" && predicted !== "same_story_unresolved";
  });
  const correctTypedLinks = positiveRelations.filter((entry) => available(entry)?.relation === (entry.review.expected as { relation: Relation }).relation).length;
  const errors = reviewed.flatMap((entry) => {
    const p = available(entry);
    const expected = entry.review.expected!;
    const mismatch = !p || ("relation" in expected ? p.relation !== expected.relation : p.feed !== expected.feed || p.curated !== expected.curated);
    return mismatch ? [{ caseId: entry.id, stratum: entry.stratum, expected, predicted: p || null, error: predictions.get(entry.id)?.error || (!p ? "missing prediction" : "decision mismatch") }] : [];
  });
  return {
    datasetId: dataset.datasetId, runId: bundle.runId, method: bundle.method, split,
    status: reviewed.length ? "reviewed_subset_only" : "not_measurable_without_review",
    counts: { total: relevant.length, reviewed: reviewed.length, pending: relevant.filter((e) => e.review.status === "pending").length,
      disputed: relevant.filter((e) => e.review.status === "disputed").length, unavailablePredictions: relevant.filter((e) => !available(e)).length },
    feed: metric("feed"), curated: metric("curated"),
    relation: { support: relation.length, correct: relationCorrect, accuracy: relation.length ? relationCorrect / relation.length : null,
      confirmedPredictions: confirmedPredictions.length,
      typedPrecision: confirmedPredictions.length ? correctTypedLinks / confirmedPredictions.length : null,
      typedRecall: positiveRelations.length ? correctTypedLinks / positiveRelations.length : null,
      unresolved: relation.filter((e) => available(e)?.relation === "same_story_unresolved").length },
    strata: [...new Set(relevant.map((e) => e.stratum))].map((stratum) => ({ stratum,
      total: relevant.filter((e) => e.stratum === stratum).length, reviewed: reviewed.filter((e) => e.stratum === stratum).length,
      errors: errors.filter((e) => e.stratum === stratum).length })),
    errors, gate: "not_assessed; professional review, sample coverage and critical-case checks required",
  };
}

export function auditSnapshot(contents: ContentItem[]) {
  return {
    records: contents.length, visible: contents.filter(isFeedEligible).length,
    curatedVisible: contents.filter((c) => c.recommended && isFeedEligible(c)).length,
    invalidScoreIds: contents.filter((c) => c.pipeline && (!Number.isInteger(c.pipeline.score) || c.pipeline.score < 0 || c.pipeline.score > 100)).map((c) => c.id),
    invalidCuratedIds: contents.filter((c) => c.recommended && (!(c.pipeline?.score && c.pipeline.score > CURATION_FLOOR && c.pipeline.score <= 100) || c.pipeline?.sourceTier === "SIGNAL")).map((c) => c.id),
    storedCuratedNotVisibleIds: contents.filter((c) => c.recommended && !isFeedEligible(c)).map((c) => c.id),
    note: "Rule audit only; stored average scores do not prove historical dual-score provenance or editorial accuracy.",
  };
}
