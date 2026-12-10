import type { ContentItem } from "./contracts/content";
import type { StoryCluster, SourceTier } from "./contracts/pipeline";
import { isFeedEligible } from "./feed-policy";
import { getDomain } from "tldts";
import { sourceKey } from "./policy-context";
import { normalizeText } from "./pipeline/text";
import { calculateHeat } from "./pipeline/heat";

export const HOTSPOT_RULE_VERSION = "publisher-attention-v2";
const WINDOW_MS = 48 * 3_600_000;
const DISCOVERY_DOMAINS = new Set(["google.com", "bing.com", "sogou.com", "baidu.com", "googleusercontent.com", "t.co", "bit.ly", "x.com", "twitter.com", "facebook.com", "linkedin.com", "weixin.qq.com", "youtube.com"]);

// A directly addressable publishing site, not proof of independent reporting,
// ownership, issuer identity or corroboration. Discovery channels never count.
export function hotspotPublisher(item: ContentItem): { key: string; article: string } | undefined {
  const article = sourceKey(item.articleUrl || "");
  if (!article) return;
  const url = new URL(article);
  const domain = getDomain(url.hostname, { allowPrivateDomains: true });
  if (!domain || /^google\./.test(domain)
    || [...DISCOVERY_DOMAINS].some((blocked) => domain === blocked || url.hostname === blocked || url.hostname.endsWith(`.${blocked}`))
    || url.pathname === "/") return;
  return { key: domain, article };
}

interface Report { item: ContentItem; publisher: string; article: string; headline: string; body: string }
function reportsFor(story: StoryCluster, byId: Map<string, ContentItem>, at: number): Report[] {
  const sameOccurrence = new Set(story.relations.filter((r) => r.relation === "SAME_OCCURRENCE" && r.confidence >= 0.92).map((r) => r.memberId));
  sameOccurrence.add(story.rootId);
  return [...new Set(story.memberIds)].flatMap((id): Report[] => {
    const item = byId.get(id);
    if (!item || !sameOccurrence.has(id) || !isFeedEligible(item) || item.pipeline?.sourceTier === "SIGNAL") return [];
    const age = at - Date.parse(item.publishedAt);
    if (!Number.isFinite(age) || age < 0) return [];
    const publisher = hotspotPublisher(item);
    if (!publisher) return [];
    const headline = normalizeText(item.title).replace(/\s+(?:eco business|reuters|bloomberg|associated press)$/i, "");
    const body = normalizeText(item.body || "");
    return [{ item, publisher: publisher.key, article: publisher.article,
      headline: headline.length >= 30 ? headline : "", body: body.length >= 200 ? body : "" }];
  });
}

// Merge both site aliases and verbatim/syndicated copies. This is intentionally
// conservative: identical headlines cannot prove two independent reports.
function publisherGroups(reports: Report[]): Report[][] {
  const parents = reports.map((_, i) => i);
  const root = (i: number): number => parents[i] === i ? i : (parents[i] = root(parents[i]));
  const seen = new Map<string, number>();
  reports.forEach((report, i) => {
    for (const key of [`site:${report.publisher}`, `url:${report.article}`, report.headline && `title:${report.headline}`, report.body && `body:${report.body}`]) {
      if (!key) continue;
      const prior = seen.get(key);
      if (prior !== undefined) parents[root(i)] = root(prior);
      else seen.set(key, i);
    }
  });
  const groups = new Map<number, Report[]>();
  reports.forEach((report, i) => { const key = root(i); groups.set(key, [...(groups.get(key) || []), report]); });
  return [...groups.values()];
}

/** Same rule at publication and read time; stale JSON cannot keep a hotspot alive. */
export function selectHotspots(stories: readonly StoryCluster[], contents: readonly ContentItem[], now = new Date()): StoryCluster[] {
  const at = now.getTime();
  if (!Number.isFinite(at)) return [];
  const byId = new Map(contents.map((item) => [item.id, item]));
  // A selected representative is mandatory. Discard impossible stories before
  // parsing publisher URLs or normalising text; all remaining gates stay below.
  const selectedIds = new Set(contents.filter(item => item.recommended === true && item.pipeline?.scorePass === true).map(item => item.id));
  const result: StoryCluster[] = [];
  for (const story of stories) {
    if (!story.memberIds.some(id => selectedIds.has(id))) continue;
    const candidates = reportsFor(story, byId, at);
    // Use the first publication of each site/copy group, including old records.
    // A later search import or duplicate must not revive an expired report.
    const groups = publisherGroups(candidates).filter((group) =>
      at - Math.min(...group.map(({ item }) => Date.parse(item.publishedAt))) <= WINDOW_MS);
    const reports = groups.flat();
    const selected = reports.filter(({ item }) => item.recommended === true && item.pipeline?.scorePass === true);
    if (!selected.length) continue;
    if (groups.length < 2) continue;
    const anchor = selected.sort((a, b) => (b.item.pipeline?.score || 0) - (a.item.pipeline?.score || 0) || a.item.publishedAt.localeCompare(b.item.publishedAt))[0].item;
    const representatives = groups.map((group) => group.slice().sort((a, b) => a.item.publishedAt.localeCompare(b.item.publishedAt))[0]);
    const evidence = representatives.map(({ item, publisher }) => ({ sourceId: publisher,
      sourceTier: (["T1", "T1_5", "T2"].includes(item.pipeline?.sourceTier || "") ? item.pipeline!.sourceTier : "T2") as SourceTier,
      publishedAt: item.publishedAt, editorialSource: true }));
    const heat = calculateHeat(evidence, now);
    if (heat.score <= 0) continue;
    const dates = reports.map(({ item }) => item.publishedAt).sort((a, b) => Date.parse(a) - Date.parse(b));
    result.push({ ...story, rootId: anchor.id, title: anchor.titleZh || anchor.title,
      digest: anchor.summaryZh || anchor.summary, latest: anchor.summaryZh || anchor.summary,
      memberIds: reports.map(({ item }) => item.id), facts: story.facts.filter((f) => reports.some(({ item }) => item.id === f.materialId)),
      relations: story.relations.filter((r) => reports.some(({ item }) => item.id === r.memberId)),
      participants: representatives.map((report) => report.publisher), sourceNames: representatives.map((report) => report.publisher),
      firstPublishedAt: dates[0], latestPublishedAt: dates[dates.length - 1], heat: heat.score,
      signalCount: 0, heat6hAgo: undefined, trend: "unknown", trendPct: null, badges: [],
      hotspotRuleVersion: HOTSPOT_RULE_VERSION,
      attentionReason: anchor.recommendReason?.trim() || `${groups.length}组来源在近48小时报道同一事件` });
  }
  return result.sort((a, b) => b.heat - a.heat || Date.parse(b.latestPublishedAt) - Date.parse(a.latestPublishedAt)).slice(0, 30);
}
