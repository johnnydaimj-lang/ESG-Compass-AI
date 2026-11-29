import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { companyMaterialHash, resolveCompanyEvidence } from "../lib/company-evidence";
import { isCompanyLearning } from "../lib/company-learning";
import CompanyLearning from "../components/CompanyLearning";
import type { ContentItem } from "../lib/contracts/content";

const snapshot = JSON.parse(readFileSync("data/research/company-event-evidence.json", "utf8"));
const contents = JSON.parse(readFileSync("data/publication/contents.json", "utf8")) as ContentItem[];
const item = contents.find((entry) => entry.id === snapshot.entries[0].contentId)!;
const clone = () => structuredClone(snapshot);

test("reviewed event links bind material revision and retain public feed requirements", () => {
  const resolved = resolveCompanyEvidence(snapshot, item, "2026-11-29");
  assert.ok(resolved);
  assert.equal(resolveCompanyEvidence(snapshot, { ...item, title: "Different event by the same company" }, "2026-11-29"), undefined);
  assert.equal(resolveCompanyEvidence(snapshot, { ...item, summaryZh: "已修订的事实和影响口径。" }, "2026-11-29"), undefined);
  assert.equal(resolveCompanyEvidence(snapshot, { ...item, articleUrl: "https://example.com/other" }, "2026-11-29"), undefined);
  const unavailable = { ...item, pipeline: { ...item.pipeline!, scoreStatus: "unavailable" as const } };
  const raw = clone(); raw.entries[0].materialHash = companyMaterialHash(unavailable);
  assert.equal(resolveCompanyEvidence(raw, unavailable, "2026-11-29"), undefined);
  assert.equal(resolveCompanyEvidence(snapshot, { ...item, id: "same-topic-other-event" }, "2026-11-29"), undefined);
});

test("incomplete, ambiguous, future or index evidence is hidden rather than guessed", () => {
  for (const mutate of [
    (raw: any) => raw.entries.push(raw.entries[0]),
    (raw: any) => raw.entries[0].checkedOn = "2026-11-30",
    (raw: any) => raw.entries[0].primary.publishedOn = "2026-02-30",
    (raw: any) => raw.entries[0].primary.locator = "",
    (raw: any) => raw.entries[0].primary.supportingExcerpt = "",
    (raw: any) => raw.entries[0].reviewMethod = "topic_match",
    (raw: any) => raw.entries[0].primary.url = "https://www.gov.uk/",
    (raw: any) => { raw.entries[0].primary.url = "https://news.google.com/articles/id"; raw.entries[0].primary.host = "news.google.com"; },
    (raw: any) => raw.entries[0].learning.appliesWhen = "",
    (raw: any) => raw.entries[0].learning.checks = [],
  ]) {
    const raw = clone(); mutate(raw);
    assert.equal(resolveCompanyEvidence(raw, item, "2026-11-29"), undefined);
  }
  assert.equal(resolveCompanyEvidence(snapshot, item, "invalid"), undefined);
});

test("all supplied event evidence has live matching revisions and bounded learning", () => {
  for (const entry of snapshot.entries) {
    const content = contents.find((candidate) => candidate.id === entry.contentId)!;
    assert.ok(content);
    assert.ok(resolveCompanyEvidence(snapshot, content, "2026-11-29"), entry.contentId);
    assert.ok(isCompanyLearning(entry.learning));
  }
});

test("self-check guidance is progressive disclosure and distinguishes inference", () => {
  const html = renderToStaticMarkup(createElement(CompanyLearning, { learning: snapshot.entries[0].learning }));
  assert.match(html, /<details\b/);
  assert.doesNotMatch(html, /<details\b[^>]*\bopen(?:=|[\s>])/);
  assert.ok(html.includes("适用前提") && html.includes("判断边界") && html.includes("编辑分析"));
});
