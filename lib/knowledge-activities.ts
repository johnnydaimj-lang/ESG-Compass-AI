import { sourceKey } from "./policy-context";
import type { ContentItem } from "./contracts/content";
import { isFeedEligible } from "./feed-policy";

// A reviewed source URL, rather than a conference keyword, connects the two views.
export function activityEventLinks(entries: readonly ResolvedActivity[], contents: readonly ContentItem[]): Record<string, { id: string; title: string }[]> {
  const byUrl = new Map<string, ContentItem[]>();
  for (const item of contents) {
    if (!isFeedEligible(item)) continue;
    const key = sourceKey(item.articleUrl || item.sourceUrl);
    if (key) byUrl.set(key, [...(byUrl.get(key) || []), item]);
  }
  return Object.fromEntries(entries.map(entry => [entry.id, [...new Map(entry.sources.flatMap(source => byUrl.get(sourceKey(source.url)) || []).map(item => [item.id, { id: item.id, title: item.titleZh || item.title }])).values()]]));
}

export const ACTIVITY_KINDS = { discussion: "议题与成果", insight: "观点洞见", report: "公开报告", award: "透明奖项" } as const;
export type ActivityKind = keyof typeof ACTIVITY_KINDS;
export interface ActivitySource {
  id: string; title: string; issuer: string; url: string; locator: string; reviewedOn: string;
}
export interface KnowledgeActivity {
  id: string; kind: ActivityKind; topic: string; event: string; eventDate: string; date: string; dateKind: "published" | "outcome";
  title: string; summary: string; significance: string; boundary: string; reviewedOn: string;
  reviewMethod: "assistant_source_check"; sourceIds: string[];
  discussion?: { question: string; developments: { statement: string; sourceId: string }[]; nextWatch: string };
  insight?: { speaker: string; argument: string; reasoning: string; suggestion: string; sourceId: string };
  report?: { title: string; publishedOn: string; publicationSourceId: string; contextSourceId: string; context: "launched" | "discussed"; downloadUrl: string; language: string; fullText: true };
  award?: { cycle: string; application: { sourceId: string; cycle: string }; criteria: { sourceId: string; cycle: string; explanation: string }; winners: { sourceId: string; cycle: string }; eligibility: string; participation: string };
}
export interface ActivityDocumentCheck {
  url: string; finalUrl?: string; checkedOn: string; anonymous: boolean; httpStatus?: number;
  contentType?: string | null; bytes?: number; pdfSignature?: boolean; sha256?: string | null; error?: string;
}
export interface ResolvedActivity extends KnowledgeActivity { sources: ActivitySource[] }
export interface ActivityConference { id: string; event: string; date: string; items: ResolvedActivity[] }

// Use the activity date to position conferences. Material publication dates
// only order the results within a conference; filtering must not move it.
export function groupActivityConferences(entries: readonly ResolvedActivity[]): ActivityConference[] {
  const groups = new Map<string, ActivityConference>();
  for (const entry of entries) {
    const id = `${entry.eventDate.slice(0, 4)}:${entry.event}`;
    const group = groups.get(id) || { id, event: entry.event, date: entry.eventDate, items: [] };
    if (entry.eventDate > group.date) group.date = entry.eventDate;
    group.items.push(entry); groups.set(id, group);
  }
  return [...groups.values()].map(group => ({ ...group, items: group.items.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)) }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.event.localeCompare(b.event, "zh-CN"));
}
const object = (x: unknown): x is Record<string, any> => !!x && typeof x === "object" && !Array.isArray(x);
const text = (x: unknown, max = 420): x is string => typeof x === "string" && !!x.trim() && x.length <= max;
const date = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;
const fresh = (day: unknown, asOf: string, max = 60) => date(day) && day <= asOf && (Date.parse(asOf) - Date.parse(day)) / 86400000 <= max;
export function publicActivityUrl(value: unknown): value is string {
  if (!text(value, 2000) || !sourceKey(value)) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && !u.port && u.pathname !== "/"
      && !/^(?:localhost|\d+(?:\.\d+){3}|\[)/i.test(u.hostname) && !/\.(?:local|internal)$/i.test(u.hostname);
  } catch { return false; }
}
export function verifiedActivityDownload(check: unknown, url: string, asOf: string) {
  return object(check) && check.url === url && publicActivityUrl(check.finalUrl)
    && fresh(check.checkedOn, asOf, 14) && check.anonymous === true && check.httpStatus === 200
    && /^(?:application\/pdf|application\/octet-stream)(?:;|$)/i.test(check.contentType || "")
    && Number.isInteger(check.bytes) && check.bytes >= 1024 && check.bytes <= 20 * 1024 * 1024
    && check.pdfSignature === true && typeof check.sha256 === "string" && /^[a-f0-9]{64}$/.test(check.sha256) && !check.error;
}

// This is an explicitly reviewed knowledge collection, not a keyword news feed.
// Provenance roles and kind-specific requirements are validated before limiting.
export function resolveKnowledgeActivities(raw: unknown, checks: unknown, asOf: string): ResolvedActivity[] {
  if (!date(asOf) || !object(raw) || raw.version !== 1 || !Array.isArray(raw.sources) || !Array.isArray(raw.entries)) return [];
  const sourceMap = new Map<string, ActivitySource>();
  const duplicateSources = new Set<string>();
  for (const source of raw.sources) {
    if (!object(source) || !["id", "title", "issuer", "locator"].every(k => text(source[k])) || !publicActivityUrl(source.url) || !fresh(source.reviewedOn, asOf)) continue;
    if (sourceMap.has(source.id)) duplicateSources.add(source.id);
    sourceMap.set(source.id, source as ActivitySource);
  }
  duplicateSources.forEach(id => sourceMap.delete(id));
  const documentChecks = object(checks) && checks.version === 1 && Array.isArray(checks.checks) ? checks.checks : [];
  const ids = new Set<string>(), groups = new Set<string>(), result: ResolvedActivity[] = [];
  for (const entry of raw.entries) {
    if (!object(entry) || !["id", "topic", "event", "title", "summary", "significance", "boundary"].every(k => text(entry[k]))
      || !Object.hasOwn(ACTIVITY_KINDS, entry.kind) || !fresh(entry.reviewedOn, asOf) || entry.reviewMethod !== "assistant_source_check"
      || !date(entry.date) || entry.date > entry.reviewedOn || !["published", "outcome"].includes(entry.dateKind) || !date(entry.eventDate) || entry.eventDate > entry.reviewedOn
      || !Array.isArray(entry.sourceIds) || !entry.sourceIds.length || new Set(entry.sourceIds).size !== entry.sourceIds.length
      || !entry.sourceIds.every((id: unknown) => typeof id === "string" && sourceMap.has(id) && sourceMap.get(id)!.reviewedOn <= entry.reviewedOn)
      || ids.has(entry.id)) continue;
    if (["discussion", "insight", "report", "award"].some(kind => kind !== entry.kind && entry[kind] !== undefined)) continue;
    const hasSource = (id: unknown) => typeof id === "string" && entry.sourceIds.includes(id);
    const sources = entry.sourceIds.map((id: string) => sourceMap.get(id)!);
    if (entry.kind === "discussion") {
      const d = entry.discussion;
      if (!object(d) || !text(d.question) || !text(d.nextWatch) || !Array.isArray(d.developments) || d.developments.length < 2
        || !d.developments.every((x: unknown) => object(x) && text(x.statement) && hasSource(x.sourceId))) continue;
    } else if (entry.kind === "insight") {
      const v = entry.insight;
      if (!object(v) || !["speaker", "argument", "reasoning", "suggestion"].every(k => text(v[k]))
        || new Set([v.argument, v.reasoning, v.suggestion]).size !== 3 || !hasSource(v.sourceId)) continue;
    } else if (entry.kind === "report") {
      const r = entry.report;
      if (!object(r) || !text(r.title) || !text(r.language) || !date(r.publishedOn) || r.publishedOn > entry.reviewedOn || r.fullText !== true
        || !["launched", "discussed"].includes(r.context) || (r.context === "launched" && r.publishedOn > entry.eventDate)
        || !hasSource(r.publicationSourceId) || !hasSource(r.contextSourceId) || !publicActivityUrl(r.downloadUrl)
        || !Array.isArray(raw.documentHosts) || !raw.documentHosts.includes(new URL(r.downloadUrl).hostname)) continue;
      const matches = documentChecks.filter((c: unknown) => object(c) && c.url === r.downloadUrl);
      // Conflicting or duplicate check records must not allow an old pass to win.
      if (matches.length !== 1 || !verifiedActivityDownload(matches[0], r.downloadUrl, asOf)
        || !raw.documentHosts.includes(new URL(matches[0].finalUrl).hostname)) continue;
    } else {
      const a = entry.award;
      if (!object(a) || !text(a.cycle, 60) || !text(a.eligibility) || !text(a.participation)
        || !["application", "criteria", "winners"].every(k => object(a[k]) && a[k].cycle === a.cycle && hasSource(a[k].sourceId))
        || !text(a.criteria.explanation)) continue;
    }
    const group = `${entry.event}:${entry.topic}`;
    if (groups.has(group)) continue;
    ids.add(entry.id); groups.add(group);
    result.push({ ...(entry as KnowledgeActivity), sources });
  }
  return result.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
