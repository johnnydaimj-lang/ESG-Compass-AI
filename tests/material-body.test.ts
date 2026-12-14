import test from "node:test";
import assert from "node:assert/strict";
import type { RawMaterial } from "../lib/contracts/pipeline";
import { retainOriginalBody, retainPublicationHold, retainUnchangedEvaluation } from "../lib/pipeline/material-body";
test("same-article RSS refresh retains captured original text without crossing occurrence identity", () => {
  const raw = { id: "a", title: "Original", articleUrl: "https://example.org/a", publishedAt: "2026-12-06", body: "Captured source text", content: {} } as RawMaterial;
  const fresh = { ...raw, body: "", content: {} } as RawMaterial;
  retainOriginalBody(fresh, raw); assert.equal(fresh.body, raw.body);
  for (const change of [{ id: "b" }, { articleUrl: "https://example.org/b" }, { title: "Different" }, { publishedAt: "2026-12-07" }]) {
    const next = { ...raw, ...change, body: "", content: {} } as RawMaterial;
    retainOriginalBody(next, raw); assert.equal(next.body, "");
  }
  const newer = { ...raw, body: "New captured text", content: {} } as RawMaterial;
  retainOriginalBody(newer, raw); assert.equal(newer.body, "New captured text");
});

test("unchanged live articles retain evaluation metadata; changed inputs remain eligible for reassessment", () => {
  const previous = { id: "a", title: "Original", articleUrl: "https://example.org/a", publishedAt: "2026-12-03", sourceName: "Publisher", sourceUrl: "https://example.org/feed", sourceTier: "T1_5", contentType: "行业", summary: "Original summary", body: "Complete captured body", esgTopic: "气候风险", legacyRecommended: false,
    content: { pipeline: { scoreStatus: "scored", score: 40, scoreThreshold: 75, scorePass: false }, recommended: false, recommendReason: "", esgTopic: "气候风险" } } as RawMaterial;
  const fresh = { ...previous, body: "Complete  captured body", content: {} } as RawMaterial;
  retainUnchangedEvaluation(fresh, previous);
  assert.equal(fresh.content.pipeline?.score, 40); assert.equal(fresh.content.recommended, false);
  assert.notEqual(fresh.content.pipeline, previous.content.pipeline);
  for (const change of [{ id: "b" }, { articleUrl: "https://example.org/b" }, { title: "Changed" }, { publishedAt: "2026-12-04" }, { body: "Revised body" }, { summary: "Revised summary" }, { sourceTier: "T2" }, { sourceUrl: "https://other.example/feed" }, { contentType: "政策" }]) {
    const changed = { ...previous, ...change, content: {} } as RawMaterial;
    retainUnchangedEvaluation(changed, previous); assert.equal(changed.content.pipeline, undefined);
  }
});

test("source review holds survive same-article refreshes even when text changes", () => {
  const previous = { id: "held", title: "Article", articleUrl: "https://example.org/article", publishedAt: "2026-12-09", body: "Old body", content: { publicationHold: { reason: "source_date_conflict", reviewedOn: "2026-12-14", evidenceUrl: "https://example.org/article", note: "Publisher date conflicts with discovery date" } } } as RawMaterial;
  const fresh = { ...previous, body: "New body", content: {} } as RawMaterial;
  retainPublicationHold(fresh, previous);
  assert.deepEqual(fresh.content.publicationHold, previous.content.publicationHold);
  for (const change of [{ id: "other" }, { title: "Changed headline" }, { publishedAt: "2026-12-10" }]) {
    const refreshed = { ...fresh, ...change, content: {} } as RawMaterial;
    retainPublicationHold(refreshed, previous); assert.deepEqual(refreshed.content.publicationHold, previous.content.publicationHold);
  }
  const different = { ...fresh, articleUrl: "https://example.org/other", content: {} } as RawMaterial;
  retainPublicationHold(different, previous); assert.equal(different.content.publicationHold, undefined);
});
