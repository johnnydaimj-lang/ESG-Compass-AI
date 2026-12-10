import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import type { ContentItem } from "../lib/contracts/content";
import { createProgressReader } from "../lib/event-progress-store";
import { resolveProgress } from "../lib/event-progress";
import { createPolicyRelationLookup, policyRelationsForEvent } from "../lib/policy-context";

const contents = JSON.parse(readFileSync("data/publication/contents.json", "utf8")) as ContentItem[];
const seed = JSON.parse(readFileSync("data/publication/event-progress.json", "utf8"));
const interpretation = "src-fu90e2";

test("one-generation reader preserves progress, policy links, missing IDs and caller isolation", () => {
  const day = "2026-12-10", reader = createProgressReader(() => seed, () => contents, () => day);
  assert.deepEqual(reader.getProgressMatters(), resolveProgress(seed, contents, day));
  for (const id of [interpretation, "src-iauei6", "missing"]) assert.deepEqual(reader.getPolicyRelationsForEvent(id), policyRelationsForEvent(seed, contents, id, day));
  const before = reader.getProgressMatters();
  if (before.length) { before[0].title = "caller mutation"; before[0].entries[0].content.summary = "caller mutation"; }
  assert.deepEqual(reader.getProgressMatters(), resolveProgress(seed, contents, day));
  const links = reader.getPolicyRelationsForEvent(interpretation);
  links[0].policy.document.url = "https://example.com/altered";
  links[0].policy.insights[0].content.summary = "caller mutation";
  assert.deepEqual(reader.getPolicyRelationsForEvent(interpretation), policyRelationsForEvent(seed, contents, interpretation, day));
});

test("replacement of evidence, contents and UTC review day invalidates the read model", () => {
  let snapshot = structuredClone(seed), items = structuredClone(contents), day = "2026-12-10";
  const reader = createProgressReader(() => snapshot, () => items, () => day);
  assert.ok(reader.getPolicyRelationsForEvent(interpretation).length);
  items = items.map(item => item.id === interpretation ? { ...item, pipeline: { ...item.pipeline!, score: 0 } } : item);
  assert.deepEqual(reader.getPolicyRelationsForEvent(interpretation), []);
  items = structuredClone(contents);
  assert.ok(reader.getPolicyRelationsForEvent(interpretation).length);
  snapshot = { ...snapshot, version: 2 };
  assert.deepEqual(reader.getProgressMatters(), []);
  assert.deepEqual(reader.getPolicyRelationsForEvent(interpretation), []);
  snapshot = structuredClone(seed);
  const uk = snapshot.matters.find((matter: { id: string }) => matter.id === "uk-human-rights-due-diligence");
  uk.policy.document.verifiedOn = "2026-12-11";
  assert.deepEqual(reader.getPolicyRelationsForEvent(interpretation), []);
  day = "2026-12-11";
  assert.ok(reader.getPolicyRelationsForEvent(interpretation).length);
});

test("ambiguous progress stays hidden while policy links remain independent of timeline validity", () => {
  const matter = seed.matters.find((entry: { id: string }) => entry.id === "uk-human-rights-due-diligence");
  const snapshot = { version: 1, matters: [matter, { ...matter, id: "duplicate-membership" }] };
  const reader = createProgressReader(() => snapshot, () => contents, () => "2026-12-10");
  assert.deepEqual(reader.getProgressMatters(), []);
  assert.equal(reader.getPolicyRelationsForEvent(interpretation).length, 1);
});

test("indexed policy matching retains first eligible current occurrence and distinct document queries", () => {
  const policy = seed.matters.find((entry: { id: string }) => entry.id === "uk-human-rights-due-diligence").policy;
  const sample = contents.find(item => item.id === interpretation)!;
  const first = { ...sample, id: "duplicate", articleUrl: policy.document.url };
  const last = { ...sample, id: "duplicate", articleUrl: "https://example.com/unrelated" };
  const snapshot = { version: 1, matters: [{ id: "one", policy: { ...policy, eventIds: [], insights: [] } }] };
  assert.equal(createPolicyRelationLookup(snapshot, [first, last], "2026-12-10")("duplicate").length, 1);
  assert.equal(createPolicyRelationLookup(snapshot, [last, first], "2026-12-10")("duplicate").length, 0);
});
