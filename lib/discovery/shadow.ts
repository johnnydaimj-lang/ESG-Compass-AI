import Parser from "rss-parser";
import { load } from "cheerio";
import { createHash } from "node:crypto";
import { compileDiscoveryDraft, type DiscoveryDraftPlan } from "./task-plan";
import { isPeriodicRoundupTitle } from "../roundup-policy";
import { isWithinSourceScope } from "../pipeline/source-scope";

export interface DiscoveredItem {
  title: string; articleUrl: string; publishedAt: string; publisherName: string; publisherHomeUrl: string;
  headline: string; description: string; locale: string;
}
function stripPublisher(value: string, publisher: string): string {
  if (!publisher || !value.toLowerCase().endsWith(publisher.toLowerCase())) return value.trim();
  return value.slice(0, -publisher.length).replace(/[\s\-–—]+$/, "").trim();
}
export async function parseDiscoveryFeed(xml: string, locale: string): Promise<DiscoveredItem[]> {
  if (!/<rss\b/i.test(xml) || !/<channel\b/i.test(xml)) throw new Error("Response is not an RSS channel");
  const parser = new Parser<Record<string, never>, { publisher?: ({ _: string; $?: { url?: string } } | string)[] }>({ customFields: { item: [["source", "publisher", { keepArray: true }]] } });
  const feed = await parser.parseString(xml);
  return (feed.items || []).map((item) => {
    const source = item.publisher?.[0];
    const publisherName = typeof source === "string" ? source : source?._ || "";
    const raw = item.isoDate || item.pubDate || "", timestamp = Date.parse(raw);
    const title = (item.title || "").trim();
    const description = load(item.content || item.summary || item.contentSnippet || "").text().replace(/\s+/g, " ").trim().slice(0, 600);
    return { title, headline: stripPublisher(title, publisherName), articleUrl: (item.link || "").trim(),
      publishedAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : "",
      publisherName, publisherHomeUrl: typeof source === "object" ? source?.$?.url || "" : "",
      description: stripPublisher(description, publisherName), locale };
  });
}
export function discoveryUrlKey(value: string): string {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.hostname !== "news.google.com" || !u.pathname.startsWith("/rss/articles/")) return "";
    return `${u.origin}${u.pathname}`;
  } catch { return ""; }
}
export function roundRobinUnique(feeds: DiscoveredItem[][], limit: number) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new Error("Invalid shared task cap");
  const seen = new Set<string>(), items: DiscoveredItem[] = [];
  let duplicates = 0;
  const max = Math.max(0, ...feeds.map((feed) => feed.length));
  for (let i = 0; i < max && items.length < limit; i++) for (const feed of feeds) {
    const item = feed[i]; if (!item || items.length >= limit) continue;
    const key = discoveryUrlKey(item.articleUrl);
    if (!key) continue;
    if (seen.has(key)) { duplicates++; continue; }
    seen.add(key); items.push(item);
  }
  return { items, duplicates };
}

const patterns: Record<string, [RegExp, RegExp, RegExp?]> = {
  "climate-operating-impact": [/flood|hurricane|heatwave|extreme heat|drought|洪水|台风|高温|干旱/i, /shutdown|disrupt|loss|damage|停产|停工|损失|中断/i, /factory|plant|company|supplier|manufactur|operation|profit|earning|企业|工厂|公司|供应链|基地|园区/i],
  "rights-supply-chain": [/forced labo|human rights|child labo|人权|强迫劳动|劳工|童工/i, /penalt|ban|investigat|court|lawsuit|enforce|fine|调查|处罚|禁令|诉讼|整改/i],
  "environment-nature-enforcement": [/pollution|deforestation|biodiversity|污染|环保|生物多样性|毁林/i, /penalt|suspension|permit|enforce|fine|停工|检查|处罚|许可|整改/i],
  "disclosure-policy-execution": [/sustainab|climate disclosure|human rights due diligence|supply.chain due diligence|可持续披露|气候披露|人权尽职调查|供应链尽职调查/i, /regulat|rule|guidance|standard|draft|consult|规则|指引|实施|准则|草案/i],
  "transition-resource-action": [/recycl|decarbon|renewable|water reuse|减排|循环|绿电|再生水/i, /invest|commission|sign|agreement|投产|投资|签署|实施/i],
  "adaptation-opportunity": [/climate adaptation|climate resilience|气候适应|气候韧性|抗洪|抗旱/i, /implement|invest|project|opportun|措施|改造|项目|机遇/i],
};

export function inspectDiscoveryItem(taskId: string, item: DiscoveredItem, now: number, lookbackDays: number) {
  const value = `${item.headline} ${item.description}`;
  const taskPatterns = patterns[taskId];
  if (!taskPatterns) throw new Error(`Unknown ESG task: ${taskId}`);
  const date = Date.parse(item.publishedAt);
  const recent = Number.isFinite(date) && date <= now + 86_400_000 && date >= now - lookbackDays * 86_400_000;
  const topicMatch = taskPatterns.every((pattern) => !pattern || pattern.test(value));
  const roundup = isPeriodicRoundupTitle(item.headline);
  const sourceScopePass = isWithinSourceScope({ title: item.headline, summary: item.description, articleUrl: item.articleUrl, publishedAt: item.publishedAt },
    { profile: "esg-substantive-v1", allowedHosts: ["news.google.com"] }, now);
  return { recent, topicMatch, roundup, sourceScopePass,
    disposition: !recent ? "date_outside_window_or_unknown" : roundup ? "roundup_excluded" : !topicMatch ? "task_match_not_found_in_snippet" : "needs_original_evidence",
    evidenceStatus: "discovery_only", issuerVerified: false, bodyVerified: false, scored: false,
    note: "Keyword triage is not semantic relevance or professional truth; a negative snippet match can miss a valid original article." };
}

async function boundedText(response: Response, maxBytes = 2_000_000): Promise<{ text: string; bytes: number }> {
  if (!response.body) throw new Error("Empty RSS response body");
  const reader = response.body.getReader(), chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read(); if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) { await reader.cancel(); throw new Error("RSS response exceeds byte limit"); }
    chunks.push(value);
  }
  return { text: Buffer.concat(chunks).toString("utf8"), bytes };
}

export async function runDiscoveryShadow(plan: DiscoveryDraftPlan, options: { fetcher?: typeof fetch; now?: number; knownUrls?: string[] } = {}) {
  const tasks = compileDiscoveryDraft(plan), fetcher = options.fetcher || fetch;
  if (tasks.some((task) => !Object.hasOwn(patterns, task.taskId))) throw new Error("Unknown ESG task; no network request made");
  const now = options.now ?? Date.now(), known = new Set((options.knownUrls || []).map(discoveryUrlKey).filter(Boolean));
  let requestsMade = 0, throttled = false;
  const globalSeen = new Set<string>();
  const results = [];
  // Sequential capped requests make failures and rate limits predictable; no retry/fallback fanout.
  for (const task of tasks) {
    const feeds: DiscoveredItem[][] = [], queryRuns = [];
    for (const query of task.queries) {
      if (throttled) { feeds.push([]); queryRuns.push({ locale: query.locale, state: "skipped_rate_limit", rawCount: 0 }); continue; }
      const started = Date.now();
      try {
        requestsMade++;
        const response = await fetcher(query.url, { redirect: "error", signal: AbortSignal.timeout(20_000), headers: { Accept: "application/rss+xml,application/xml", "User-Agent": "ESG-Compass-shadow/1.0" } });
        if (response.status === 429 || response.status === 503) throttled = true;
        if (!response.ok) throw new Error(`Google RSS HTTP ${response.status}`);
        const body = await boundedText(response);
        const items = await parseDiscoveryFeed(body.text, query.locale);
        feeds.push(items);
        queryRuns.push({ locale: query.locale, state: "ok", rawCount: items.length, httpStatus: response.status, bytes: body.bytes,
          responseHash: createHash("sha256").update(body.text).digest("hex"), elapsedMs: Date.now() - started, url: query.url });
      } catch (error) {
        feeds.push([]);
        queryRuns.push({ locale: query.locale, state: "failed", rawCount: 0, error: error instanceof Error ? error.message : String(error), elapsedMs: Date.now() - started, url: query.url });
      }
    }
    const merged = roundRobinUnique(feeds, task.sharedTaskCaps.candidates);
    const candidates = merged.items.map((item) => {
      const key = discoveryUrlKey(item.articleUrl), seenInOtherTask = globalSeen.has(key);
      globalSeen.add(key);
      return { ...item, seenInPublicationByGoogleUrl: known.has(key), seenInOtherTask, triage: inspectDiscoveryItem(task.taskId, item, now, task.lookbackDays) };
    });
    results.push({ taskId: task.taskId, topic: task.topic, queryRuns, cap: task.sharedTaskCaps, duplicateIndexLinksInMerge: merged.duplicates,
      candidates, metrics: { rawFeedItems: queryRuns.reduce((n, r) => n + r.rawCount, 0), sampled: candidates.length,
        topicCandidates: candidates.filter((c) => c.triage.disposition === "needs_original_evidence").length,
        snippetScopeDisagreements: candidates.filter((c) => c.triage.topicMatch && !c.triage.sourceScopePass).length,
        originalEvidenceVerified: 0, evidenceRequests: 0, published: 0 } });
  }
  const queryRuns = results.flatMap((task) => task.queryRuns);
  const successfulQueries = queryRuns.filter((query) => query.state === "ok").length;
  const networkStatus = successfulQueries === 0 ? "all_queries_unavailable" : successfulQueries === queryRuns.length ? "ok" : "partial";
  return { version: 1, mode: "single_manual_shadow_run", networkStatus, observedAt: new Date(now).toISOString(), requestsMade, throttled,
    modelCalls: 0, originalArticleRequests: 0, published: 0, uniqueSampledIndexLinks: globalSeen.size, tasks: results,
    caveats: ["One sampled run, not seven-day validation or global coverage.", "Google snippets and publisher home URLs do not establish article evidence or issuer identity.", "Rule triage and exact index-link deduplication do not prove relevance, distinct events, independent corroboration or precision."] };
}
