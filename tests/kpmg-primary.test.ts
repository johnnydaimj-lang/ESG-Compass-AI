import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { adoptPrimaryContents } from "../lib/primary-adoption";
import { readPublishedContents, readStoredContents } from "../lib/publication-store";
import { resolveReportDocuments } from "../lib/report-documents";
import { extractUpstreamLinks } from "../lib/upstream";
import { isEditorialReferenceUrl } from "../lib/reference-links";

const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));

test("KPMG original has its own date and score while discovery remains archived", () => {
  const stored = readStoredContents().find(x => x.id === "src-2m7v79")!;
  const publicItem = readPublishedContents().find(x => x.id === stored.id)!;
  assert.equal(new URL(publicItem.articleUrl!).hostname, "kpmg.com");
  assert.equal(publicItem.publishedAt, "2026-12-08");
  assert.equal(publicItem.firstCollectedAt, stored.firstCollectedAt);
  assert.equal(publicItem.pipeline?.score, 67);
  assert.equal(publicItem.recommended, false);
  assert.ok(stored.articleUrl?.includes("esgtoday.com"));
  assert.equal(publicItem.sourceRefs?.length, 0);
  const docs = resolveReportDocuments(read("data/research/report-documents.json"), publicItem, "2026-12-11");
  assert.equal(docs.length, 1);
  assert.equal(new URL(docs[0].downloadUrl).hostname, "assets.kpmg.com");
  assert.deepEqual(resolveReportDocuments([{ ...docs[0], downloadHost: undefined }], publicItem, "2026-12-11"), []);
  assert.equal(adoptPrimaryContents([stored], read("data/primary-adoptions.json"), "2026-12-10")[0], stored);
});

test("appointment links are removed before limiting references, without claiming other links are verified", () => {
  const refs = extractUpstreamLinks('<a href="https://calendly.com/lonereport/25min">Book a call</a><a href="https://kpmg.com/xx/report">Click here</a>', "https://www.esgtoday.com/article/", { max: 1 });
  assert.equal(refs.length, 1);
  assert.equal(refs[0].sourceName, "kpmg.com");
  assert.equal(refs[0].title, undefined);
  assert.equal(isEditorialReferenceUrl("https://team.calendly.com/meeting"), false);
  assert.equal(isEditorialReferenceUrl("https://calendly.com.example.org/report"), true);
  assert.equal(isEditorialReferenceUrl("javascript:alert(1)"), false);
  assert.ok(readPublishedContents().every(item => (item.sourceRefs || []).every(ref => isEditorialReferenceUrl(ref.sourceUrl))));
});
