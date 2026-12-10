import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolveReportDocuments } from "../lib/report-documents";
import type { ContentItem } from "../lib/contracts/content";

const documents = JSON.parse(readFileSync("data/research/report-documents.json", "utf8"));
const items: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
const item = items.find((entry) => entry.id === "src-nying")!;

test("reviewed report links match the exact article and retain publication gates", () => {
  assert.equal(resolveReportDocuments(documents, item, "2026-12-11").length, 1);
  for (const changed of [{ ...item, id: "another-event" }, { ...item, title: "GLO2" },
    { ...item, articleUrl: "https://example.com/other" },
    { ...item, pipeline: { ...item.pipeline!, score: 0 } }]) {
    assert.deepEqual(resolveReportDocuments(documents, changed, "2026-12-11"), []);
  }
});

test("unreviewed, unsafe and mismatched document URLs are hidden", () => {
  for (const patch of [{ checkedOn: "2026-12-12" }, { checkedOn: "2026-02-30" },
    { evidenceLocator: "" }, { downloadUrl: "javascript:alert(1)" },
    { downloadUrl: "https://example.com/other.pdf" },
    { downloadUrl: "https://www.unccd.int/article" },
    { landingUrl: "http://www.unccd.int/report" }]) {
    assert.deepEqual(resolveReportDocuments([{ ...documents[0], ...patch }], item, "2026-12-11"), []);
  }
});
