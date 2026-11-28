import assert from "node:assert/strict";
import test from "node:test";
import { inspectDiscoveryItem, parseDiscoveryFeed, roundRobinUnique, runDiscoveryShadow, type DiscoveredItem } from "../lib/discovery/shadow";
import type { DiscoveryDraftPlan } from "../lib/discovery/task-plan";

const now = Date.parse("2026-11-28T12:00:00Z");
function item(id: string, locale = "en-US"): DiscoveredItem {
  return { title: "Factory flood shutdown", headline: "Factory flood shutdown", description: "", publisherName: "Example", publisherHomeUrl: "https://example.com",
    articleUrl: `https://news.google.com/rss/articles/${id}?oc=5`, publishedAt: "2026-11-27T08:00:00Z", locale };
}
function plan(): DiscoveryDraftPlan { return { version: 1, tasks: [{ id: "climate-operating-impact", topic: "经营影响", provider: "google-news-rss", enabled: false,
  reviewStatus: "draft", cadence: "daily", lookbackDays: 30, maxCandidates: 20, maxEvidenceFetches: 5, paidBudget: 0,
  queries: [{ locale: "en-US", text: "factory flood shutdown" }, { locale: "zh-CN", text: "洪水 企业 停产" }], evidenceRequirements: ["原文"] }] }; }
const xml = `<rss version="2.0"><channel><title>Feed</title><link>https://example.com</link><description>Test</description><item><title>Factory flood shutdown - Example</title><link>https://news.google.com/rss/articles/abc</link><pubDate>Fri, 27 Nov 2026 08:00:00 GMT</pubDate><source url="https://example.com">Example</source></item></channel></rss>`;

test("shared caps preserve both query languages and deduplicate Google tracking parameters", () => {
  const en = Array.from({ length: 25 }, (_, i) => item(`en-${i}`));
  const zh = Array.from({ length: 25 }, (_, i) => item(`zh-${i}`, "zh-CN"));
  const merged = roundRobinUnique([en, zh], 20);
  assert.equal(merged.items.filter((c) => c.locale === "en-US").length, 10);
  assert.equal(merged.items.filter((c) => c.locale === "zh-CN").length, 10);
  assert.equal(roundRobinUnique([[item("same")], [{ ...item("same"), articleUrl: "https://news.google.com/rss/articles/same?oc=9" }]], 20).items.length, 1);
});
test("RSS publisher identity is retained separately without contaminating topic evidence", async () => {
  const [parsed] = await parseDiscoveryFeed(xml, "en-US");
  assert.equal(parsed.publisherName, "Example");
  assert.equal(parsed.publisherHomeUrl, "https://example.com");
  assert.equal(parsed.headline, "Factory flood shutdown");
  const misleading = xml.replace(/Factory flood shutdown/g, "Human rights update").replace(/Example/g, "Garden Court Chambers");
  const [court] = await parseDiscoveryFeed(misleading, "en-US");
  assert.equal(inspectDiscoveryItem("rights-supply-chain", court, now, 30).topicMatch, false);
  await assert.rejects(parseDiscoveryFeed("<html>blocked</html>", "en-US"), /RSS/);
});
test("unknown and old dates stay unusable and a snippet never becomes verified evidence", () => {
  const unknown = inspectDiscoveryItem("climate-operating-impact", { ...item("a"), publishedAt: "" }, now, 30);
  assert.equal(unknown.recent, false);
  const recent = inspectDiscoveryItem("climate-operating-impact", item("b"), now, 30);
  assert.equal(recent.disposition, "needs_original_evidence");
  assert.equal(recent.bodyVerified, false);
  assert.equal(recent.scored, false);
});

test("generic financial due diligence is not sufficient ESG policy substance", () => {
  const general = { ...item("a"), headline: "《保荐人尽职调查工作准则》修订说明", description: "" };
  assert.equal(inspectDiscoveryItem("disclosure-policy-execution", general, now, 30).topicMatch, false);
  const esg = { ...item("b"), headline: "供应链人权尽职调查规则发布", description: "" };
  assert.equal(inspectDiscoveryItem("disclosure-policy-execution", esg, now, 30).topicMatch, true);
});
test("rate limiting stops later queries; a normal query failure preserves other successful results", async () => {
  let calls = 0;
  const rate = await runDiscoveryShadow(plan(), { now, fetcher: (async () => { calls++; return new Response("", { status: 429 }); }) as typeof fetch });
  assert.equal(calls, 1);
  assert.equal(rate.throttled, true);
  assert.equal(rate.networkStatus, "all_queries_unavailable");
  assert.equal(rate.tasks[0].queryRuns[1].state, "skipped_rate_limit");
  calls = 0;
  const partial = await runDiscoveryShadow(plan(), { now, fetcher: (async () => ++calls === 1 ? new Response("", { status: 500 }) : new Response(xml)) as typeof fetch });
  assert.equal(calls, 2);
  assert.equal(partial.tasks[0].candidates.length, 1);
  assert.equal(partial.networkStatus, "partial");
  assert.equal(partial.tasks[0].queryRuns[0].state, "failed");
  assert.equal(partial.published, 0);
});
test("oversized feeds fail explicitly instead of becoming successful empty data", async () => {
  const large = await runDiscoveryShadow(plan(), { now, fetcher: (async () => new Response("x".repeat(2_000_001))) as typeof fetch });
  assert.ok(large.tasks[0].queryRuns.every((q) => q.state === "failed"));
  assert.equal(large.tasks[0].candidates.length, 0);
});

test("unknown task identity is rejected before any external request", async () => {
  const unknown = plan(); unknown.tasks[0].id = "generic-finance";
  let calls = 0;
  await assert.rejects(runDiscoveryShadow(unknown, { fetcher: (async () => { calls++; return new Response(xml); }) as typeof fetch }), /Unknown ESG task/);
  assert.equal(calls, 0);
});
