import type { ContentItem } from "./contracts/content";
import { isFeedEligible } from "./feed-policy";
import { sourceKey } from "./policy-context";
import { normalizeRegion, regionDisplayName, validChinaJurisdiction } from "./world-regions";

export interface KnowledgePolicy {
  id: string; zoneId: string; region: string; countryIds: string[];
  additionalZoneIds?: string[];
  additionalZoneRegisteredOn?: Record<string, string>;
  title: string; status: "current" | "proposed" | "guidance" | "adopted_future";
  summary: string; appliesTo: string; timing: string; limitation: string;
  issuer: string; issuerHost: string; sourceUrl: string;
  documentKind: "官方指引" | "官方公告" | "咨询文件" | "法规原文";
  documentVersion: string; publishedOn?: string; reviewedOn: string; evidenceLocator: string;
  registeredOn?: string;
  effectiveOn?: string; applicationStartsOn?: string;
  reviewMethod: "assistant_source_check";
  officialReadings?: KnowledgeOfficialReading[];
  attachments?: KnowledgeAttachment[];
  evolution?: KnowledgeEvolution[];
}
export interface KnowledgeOfficialReading { title: string; sourceUrl: string; issuerHost: string; reviewedOn: string; evidenceLocator: string }
export interface KnowledgeAttachment extends KnowledgeOfficialReading { sourcePageUrl: string }
export interface KnowledgeEvolution { id: string; occurredOn: string; stage: "consultation_closed" | "issued" | "amended"; change: string; sourceUrl: string; issuerHost: string; reviewedOn: string; evidenceLocator: string }
export interface KnowledgeTrend { id: string; zoneId: string; title: string; summary: string; evidenceIds: string[] }
export interface ResolvedKnowledgePolicy extends KnowledgePolicy { fresh: boolean }
const text = (v: unknown): v is string => typeof v === "string" && !!v.trim();
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
function date(v: unknown): v is string { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v; }
function registeredForZone(item: Record<string, unknown>, zoneId: string, asOf: string): boolean {
  if (item.zoneId === zoneId) return true;
  if (!Array.isArray(item.additionalZoneIds) || !item.additionalZoneIds.includes(zoneId)) return false;
  const dates = item.additionalZoneRegisteredOn;
  if (dates === undefined) return true;
  return object(dates) && (dates[zoneId] === undefined || (date(dates[zoneId]) && dates[zoneId] <= asOf));
}

// Curated reference snapshots, not article score/cluster-derived legal classifications.
export function resolveKnowledgeEvidence(raw: unknown, zoneId: string, asOf: string) {
  const policies: ResolvedKnowledgePolicy[] = [], trends: KnowledgeTrend[] = [];
  if (!date(asOf) || !object(raw) || raw.version !== 1 || !Array.isArray(raw.policies) || !Array.isArray(raw.trends)) return { policies, trends };
  const ids = new Set<string>();
  for (const item of raw.policies) {
    if (!object(item) || !registeredForZone(item, zoneId, asOf)
      || (item.additionalZoneIds !== undefined && (!Array.isArray(item.additionalZoneIds) || !item.additionalZoneIds.every(text)))
      || !["id", "region", "title", "summary", "appliesTo", "timing", "limitation", "issuer", "issuerHost", "sourceUrl", "documentVersion", "evidenceLocator"].every((key) => text(item[key]))
      || !["current", "proposed", "guidance", "adopted_future"].includes(String(item.status)) || !["官方指引", "官方公告", "咨询文件", "法规原文"].includes(String(item.documentKind))
      || !Array.isArray(item.countryIds) || !item.countryIds.every((id) => typeof id === "string" && /^[a-z]{2}$/.test(id))
      || (!item.countryIds.length && !(item.region === "全球" && item.status === "guidance" && item.documentKind === "官方指引"))
      || (item.region === "全球" && item.countryIds.length > 0)
      || !date(item.reviewedOn) || item.reviewedOn > asOf || item.reviewMethod !== "assistant_source_check"
      || (item.registeredOn !== undefined && (!date(item.registeredOn) || item.registeredOn > asOf))
      || (item.publishedOn !== undefined && (!date(item.publishedOn) || item.publishedOn > item.reviewedOn)) || ids.has(item.id as string)) continue;
    if (!validChinaJurisdiction(item.region as string, item.countryIds as string[])) continue;
    if ((item.effectiveOn !== undefined && !date(item.effectiveOn)) || (item.applicationStartsOn !== undefined && !date(item.applicationStartsOn))) continue;
    if (item.status === "adopted_future" && (!date(item.applicationStartsOn) || item.applicationStartsOn <= item.reviewedOn || item.documentKind === "咨询文件")) continue;
    const key = sourceKey(item.sourceUrl as string);
    if (!key) continue;
    const url = new URL(key);
    if (url.protocol !== "https:" || url.hostname !== item.issuerHost || url.pathname === "/") continue;
    // A proposal cannot be promoted to a present requirement by date or keyword matching.
    if (item.status === "current" && item.documentKind === "咨询文件") continue;
    const evolution: KnowledgeEvolution[] = [], stepIds = new Set<string>();
    for (const step of Array.isArray(item.evolution) ? item.evolution : []) {
      if (!object(step) || !text(step.id) || stepIds.has(step.id) || !["consultation_closed", "issued", "amended"].includes(String(step.stage))
        || !text(step.change) || !text(step.evidenceLocator) || !date(step.occurredOn) || !date(step.reviewedOn)
        || step.occurredOn > step.reviewedOn || step.reviewedOn > asOf || step.reviewedOn > item.reviewedOn || step.issuerHost !== item.issuerHost || !text(step.sourceUrl)) continue;
      const stepKey = sourceKey(step.sourceUrl); if (!stepKey) continue;
      const stepUrl = new URL(stepKey);
      if (stepUrl.protocol !== "https:" || stepUrl.hostname !== step.issuerHost || stepUrl.pathname === "/") continue;
      stepIds.add(step.id); evolution.push(step as unknown as KnowledgeEvolution);
    }
    evolution.sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || a.id.localeCompare(b.id));
    const officialReadings: KnowledgeOfficialReading[] = [], readingUrls = new Set<string>();
    for (const reading of Array.isArray(item.officialReadings) ? item.officialReadings : []) {
      if (!object(reading) || !text(reading.title) || !text(reading.evidenceLocator) || !text(reading.sourceUrl)
        || reading.issuerHost !== item.issuerHost || !date(reading.reviewedOn) || reading.reviewedOn > item.reviewedOn
        || (Date.parse(asOf) - Date.parse(reading.reviewedOn)) / 86400000 > 60) continue;
      const readingKey = sourceKey(reading.sourceUrl); if (!readingKey || readingKey === key || readingUrls.has(readingKey)) continue;
      const readingUrl = new URL(readingKey);
      if (readingUrl.protocol !== "https:" || readingUrl.hostname !== reading.issuerHost || readingUrl.pathname === "/") continue;
      readingUrls.add(readingKey); officialReadings.push(reading as unknown as KnowledgeOfficialReading);
    }
    const attachments: KnowledgeAttachment[] = [], attachmentUrls = new Set<string>();
    for (const attachment of Array.isArray(item.attachments) ? item.attachments : []) {
      if (!object(attachment) || !text(attachment.title) || !text(attachment.evidenceLocator) || !text(attachment.sourceUrl)
        || !text(attachment.sourcePageUrl) || sourceKey(attachment.sourcePageUrl) !== key || !text(attachment.issuerHost)
        || !date(attachment.reviewedOn) || attachment.reviewedOn > item.reviewedOn
        || (Date.parse(asOf) - Date.parse(attachment.reviewedOn)) / 86400000 > 60) continue;
      const attachmentKey = sourceKey(attachment.sourceUrl); if (!attachmentKey || attachmentUrls.has(attachmentKey)) continue;
      const attachmentUrl = new URL(attachmentKey);
      if (attachmentUrl.protocol !== "https:" || attachmentUrl.hostname !== attachment.issuerHost || !/\.(docx?|pdf)$/i.test(attachmentUrl.pathname)) continue;
      attachmentUrls.add(attachmentKey); attachments.push(attachment as unknown as KnowledgeAttachment);
    }
    ids.add(item.id as string);
    policies.push({ ...(item as unknown as KnowledgePolicy), region: normalizeRegion(item.region as string), evolution, officialReadings, attachments, fresh: (Date.parse(asOf) - Date.parse(item.reviewedOn)) / 86400000 <= 60
      && !(item.status === "adopted_future" && String(item.applicationStartsOn) <= asOf) });
  }
  const freshIds = new Set(policies.filter((item) => item.fresh).map((item) => item.id));
  const trendIds = new Set<string>();
  for (const item of raw.trends) {
    if (!object(item) || item.zoneId !== zoneId || !text(item.id) || !text(item.title) || !text(item.summary) || trendIds.has(item.id)
      || !Array.isArray(item.evidenceIds) || !item.evidenceIds.length || !item.evidenceIds.every((id) => freshIds.has(id))) continue;
    trendIds.add(item.id); trends.push(item as unknown as KnowledgeTrend);
  }
  return { policies, trends };
}

export function knowledgeStatus(policy: ResolvedKnowledgePolicy) {
  if (policy.status === "adopted_future" && !policy.fresh && policy.applicationStartsOn) return "适用节点待复核 · 不自动转为现行要求";
  if (!policy.fresh) return "核对已过期 · 当前状态待复核";
  if (policy.region === "全球") return "全球参考框架 / 工具";
  return { current: "现行要求 · 核对范围内", proposed: "草案 / 拟议要求", guidance: "指引、框架与官方说明", adopted_future: "已发布 · 待常规适用" }[policy.status];
}

export function knowledgeRegionCount(policies: readonly ResolvedKnowledgePolicy[]) {
  return new Set(policies.filter((item) => item.fresh && item.countryIds.length > 0).map((item) => regionDisplayName(item.region))).size;
}

// Topic matches are discovery only; they never become legal status or a progress entry.
export function recentKnowledgeReports(items: readonly ContentItem[], asOf: string, limit = 6) {
  if (!date(asOf)) return [];
  const end = Date.parse(asOf), start = end - 89 * 86400000;
  const urls = new Set<string>(), stories = new Set<string>();
  return items.filter((item) => {
    if (!isFeedEligible(item) || Number.isNaN(Date.parse(item.publishedAt))) return false;
    const day = Date.parse(new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date(item.publishedAt)));
    return day >= start && day <= end;
  })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id))
    .filter((item) => {
      const url = sourceKey(item.articleUrl || item.sourceUrl), story = item.pipeline?.storyId;
      if (!url || urls.has(url) || (story && stories.has(story))) return false;
      urls.add(url); if (story) stories.add(story); return true;
    }).slice(0, Math.max(0, Math.min(100, Math.floor(limit))));
}
