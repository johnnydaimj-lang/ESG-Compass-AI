import { createHash } from "node:crypto";
import type { ContentItem } from "./contracts/content";
import { isFeedEligible } from "./feed-policy";
import type { KnowledgePolicy } from "./knowledge-policy";
import { regionDisplayName } from "./world-regions";
import { sourceKey } from "./policy-context";
import type { SourceConfig } from "./pipeline/collect";
import { isWithinSourceScope } from "./pipeline/source-scope";
import { isProceduralConferenceNews } from "./conference-policy";

export function hasActivityOutcomeSignal(input: string): boolean {
  return !isProceduralConferenceNews(input, input)
    && /会议|大会|峰会|论坛|conference|summit|forum|\bCOP\s?\d+/i.test(input)
    && /ESG|可持续|气候|土地|水事|水资源|生物多样性|人权|劳工|碳|climate|sustainab|water|biodiversity|human rights/i.test(input)
    && /发布.{0,30}报告|报告.{0,80}发布|report|通过|决议|协议|争议|分歧|融资|agreement|adopt|decision|findings/i.test(input);
}

export interface KnowledgeReviewCandidate {
  id: string; contentId: string; revision: string; title: string; region: string;
  sourceName: string; sourceUrl: string; publishedAt: string; discoveredOn: string;
  candidateZoneIds?: string[];
  discovery?: "official_channel";
  reviewTargets: string[]; status: "pending_primary_review" | "reviewed" | "dismissed" | "superseded";
  supersededBy?: string;
  review?: { reviewedOn: string; method: "assistant_source_check"; sourceUrl: string; locator: string; conclusion: string };
}

const zoneSignals: ReadonlyArray<[string, RegExp]> = [
  ["esg-disclosure", /CSRD|ESRS|ISSB|\bGRI\b|\bSASB\b|\bTNFD\b|\bIFRS\s*S[12]\b|SSBJ|BRSR|PSPK|SB\s?25[13]|\bNUFG\b|nachhaltigkeitsberichterstattung|berichterstattung über klimabelange|klimaberichterstattung|可持续.{0,12}(披露|报告|鉴证)|气候.{0,12}(披露|报告)|sustainability.{0,20}(report|disclos|assurance)|climate.{0,20}disclos/i],
  ["climate-risk", /气候.{0,10}(情景分析|金融风险|压力测试)|climate.{0,20}(stress test|financial risks?|scenario analysis)|\bNGFS\b/i],
  ["sustainable-supply-chain", /供应链.{0,12}(尽责|尽职|强迫劳动)|EUDR|CSDDD|\bNUFG\b|konfliktmineralien|supply.chain.{0,24}(due diligence|forced labo[u]?r)|deforestation.free/i],
  ["labor-human-rights", /强迫劳动|现代奴隶制|人权.{0,10}(尽责|尽职)|forced labo[u]?r|modern slavery|human rights due diligence|UFLPA|\bNUFG\b|menschenrecht\w*.{0,50}sorgfaltspflicht|sorgfaltspflicht\w*.{0,50}menschenrecht/i],
  ["green-finance", /绿色债券.{0,12}(原则|标准|规则|分类)|绿色金融.{0,10}分类|\bEuGB\b|green bond.{0,20}(standard|principles|taxonomy)|sustainable finance taxonomy/i],
  ["biodiversity", /生物多样性.{0,12}(框架|标准|披露|恢复)|自然恢复法规|\bTNFD\b|nature restoration (law|regulation)|biodiversity.{0,16}(framework|reporting|disclosure)/i],
  ["esg-rating", /ESG.{0,8}评级.{0,12}(监管|规则|法规|指引)|ESG ratings?.{0,20}(regulation|regulatory|licens|code of conduct)/i],
  ["circular-economy", /包装.{0,12}(法规|废弃物|生产者责任)|生态设计.{0,10}(法规|要求)|数字产品护照|\b(PPWR|ESPR)\b|packaging.{0,20}(waste regulation|producer responsibility)|ecodesign.{0,20}(regulation|requirements)/i],
  ["esg-events", /(?:COP\s?\d+|缔约方大会).{0,35}(通过|决定|协议|决议|adopt|agreement|decision)/i],
];

function fromPrimaryChannel(item: ContentItem, source: SourceConfig | undefined, now: number): boolean {
  const key = sourceKey(item.articleUrl || "");
  if (!source?.primaryReviewHosts?.length || !key || !item.title.trim()) return false;
  if (key === sourceKey(source.url) || key === sourceKey(source.rssUrl || "")) return false;
  const url = new URL(key);
  return url.protocol === "https:" && !url.port && url.pathname !== "/"
    && source.primaryReviewHosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
    && isWithinSourceScope(item, source.scope, now);
}

function primaryReviewPriority(candidate: KnowledgeReviewCandidate): number {
  return candidate.discovery === "official_channel" && candidate.status === "pending_primary_review" ? 1 : 0;
}

// A region/topic match is a discovery hint, not a reason to attach every rule
// in that jurisdiction. Match an explicit document/organisation identifier.
function targetsFor(item: ContentItem, references: readonly KnowledgePolicy[], zones: string[], input: string): string[] {
  const article = sourceKey(item.articleUrl || "");
  const generic = new Set(["ESG", "EU", "UN", "GHG", "PDF", "USD", "EUR", "UK", "US"]);
  return references.filter(ref => {
    if (regionDisplayName(ref.region) !== regionDisplayName(item.region)
      || ![ref.zoneId, ...(ref.additionalZoneIds ?? [])].some(zone => zones.includes(zone))) return false;
    if (article && sourceKey(ref.sourceUrl) === article) return true;
    const identity = `${ref.title} ${ref.issuer} ${ref.documentVersion}`;
    const codes = identity.match(/\b[A-Z][A-Z\d]{2,}(?:\s*[S]?\d+)?\b/g) || [];
    if (codes.some(code => !generic.has(code) && new RegExp(`\\b${code.replace(/\s+/g, "\\s*")}\\b`, "i").test(input))) return true;
    const quoted = [...identity.matchAll(/《([^》]{5,80})》/g)].map(match => match[1]);
    return quoted.some(name => input.includes(name))
      || (/强迫劳动|forced labo[u]?r/i.test(ref.title) && /强迫劳动|forced labo[u]?r/i.test(input));
  }).map(ref => ref.id);
}

// Discovery is a review queue; issuer identity, document status and publication remain separate decisions.
export function collectKnowledgeReviewCandidates(items: readonly ContentItem[], references: readonly KnowledgePolicy[], previous: readonly KnowledgeReviewCandidate[], asOf: string, sources: readonly SourceConfig[] = []) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(Date.parse(asOf)) || new Date(asOf).toISOString().slice(0, 10) !== asOf) return [...previous];
  const end = Date.parse(asOf) + 86400000, start = end - 31 * 86400000;
  const candidates = new Map(previous.map((item) => [item.id, item]));
  const primaryChannels = new Map(sources.filter((source) => source.enabled !== false && source.primaryReviewHosts?.length)
    .map((source) => [JSON.stringify([source.name, source.url]), source]));
  for (const item of items) {
    const at = Date.parse(item.publishedAt);
    if (!Number.isFinite(at) || at < start || at >= end) continue;
    const source = primaryChannels.get(JSON.stringify([item.sourceName, item.sourceUrl]));
    const direct = fromPrimaryChannel(item, source, end - 1);
    if (!direct && !isFeedEligible(item)) continue;
    const input = `${item.title} ${item.titleZh ?? ""} ${item.summary} ${item.summaryZh ?? ""} ${direct ? item.body ?? "" : ""}`;
    const candidateZoneIds = zoneSignals.filter(([, pattern]) => pattern.test(input)).map(([zoneId]) => zoneId);
    if (!candidateZoneIds.includes("esg-events") && hasActivityOutcomeSignal(input)) candidateZoneIds.push("esg-events");
    if (!candidateZoneIds.length) continue;
    const revision = createHash("sha256").update(JSON.stringify([item.title, item.titleZh, item.summary, item.summaryZh, item.articleUrl, item.sourceUrl, item.body, item.bodyZh])).digest("hex").slice(0, 16);
    const id = `${item.id}:${revision}`;
    const existing = candidates.get(id);
    for (const [priorId, prior] of candidates) {
      if (prior.contentId === item.id && priorId !== id && prior.status === "pending_primary_review")
        candidates.set(priorId, { ...prior, status: "superseded", supersededBy: id });
    }
    if (existing) {
      if (existing.status === "pending_primary_review") candidates.set(id, { ...existing, candidateZoneIds,
        reviewTargets: targetsFor(item, references, candidateZoneIds, input), ...(direct ? { discovery: "official_channel" } : {}) });
      else if (direct && !existing.discovery) candidates.set(id, { ...existing, discovery: "official_channel" });
      continue;
    }
    candidates.set(id, { id, contentId: item.id, revision, title: item.titleZh || item.title, region: item.region,
      sourceName: item.sourceName, sourceUrl: item.articleUrl || item.sourceUrl, publishedAt: item.publishedAt, discoveredOn: asOf,
      candidateZoneIds, ...(direct ? { discovery: "official_channel" } : {}),
      reviewTargets: targetsFor(item, references, candidateZoneIds, input),
      status: "pending_primary_review" });
  }
  return [...candidates.values()].sort((a, b) => primaryReviewPriority(b) - primaryReviewPriority(a)
    || b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id));
}
