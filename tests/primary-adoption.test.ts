import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { adoptPrimaryContents, type PrimaryAdoption } from "../lib/primary-adoption";
import type { ContentItem } from "../lib/contracts/content";
import { isFeedEligible } from "../lib/feed-policy";
import { readStoredContents, readPublishedContents } from "../lib/publication-store";

test("an existing reviewed replacement cannot silently bypass a later source hold", () => {
  const archived = readStoredContents().find(item => item.id === "src-1s2fhhz")!;
  const held: ContentItem = { ...archived, publicationHold: { reason: "source_date_conflict", reviewedOn: "2026-12-14", evidenceUrl: "https://example.com/original", note: "Additional source review pending" } };
  const adoptions = JSON.parse(readFileSync("data/primary-adoptions.json", "utf8"));
  const before = JSON.stringify(held);
  const [projected] = adoptPrimaryContents([held], adoptions, "2026-12-14");
  assert.equal(projected, held); assert.equal(isFeedEligible(projected), false);
  assert.equal(JSON.stringify(held), before);
});

test("mutation source retains discovery archive while public reads resolve the reviewed primary", () => {
  const archived = readStoredContents().find(item => item.id === "src-1s2fhhz")!;
  const before = JSON.stringify(archived);
  const publicItem = readPublishedContents().find(item => item.id === archived.id)!;
  assert.ok(archived.articleUrl?.includes("esgtoday.com"));
  assert.ok(publicItem.articleUrl?.includes("bj.admin.ch"));
  assert.equal(JSON.stringify(readStoredContents().find(item => item.id === archived.id)), before);
});

test("reviewed primary adoption replaces media copy and attribution with independently scored original", () => {
  const adoptions: PrimaryAdoption[] = JSON.parse(readFileSync("data/primary-adoptions.json", "utf8"));
  const contents: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
  const original = contents.find((item) => item.id === "src-1s2fhhz")!;
  const [adopted] = adoptPrimaryContents([original], adoptions, "2026-12-07");
  assert.equal(adopted.sourceName, "瑞士联邦委员会官方新闻（ESG合规）");
  assert.equal(adopted.region, "瑞士");
  assert.equal(adopted.publishedAt, "2026-11-25T00:00:00Z");
  assert.equal(adopted.impactAnalysis, undefined);
  assert.ok(isFeedEligible(adopted));
  assert.equal(JSON.stringify(adopted).includes("esgtoday.com"), false);
  assert.equal(adoptPrimaryContents([original], adoptions, "2026-12-06")[0], original);
  assert.equal(adoptPrimaryContents([{ ...original, articleUrl: "https://other.example/item" }], adoptions, "2026-12-07")[0].sourceName, original.sourceName);
  assert.equal(adoptPrimaryContents([adopted], adoptions, "2026-12-07")[0], adopted);
});
