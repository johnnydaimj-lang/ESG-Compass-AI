import type { ContentItem } from "@/lib/contracts/content";
import type { DailyReport, DailyReportItem, DailyReportSection, StoryCluster } from "@/lib/contracts/pipeline";
import { isFeedEligible } from "@/lib/feed-policy";
import { selectHotspots } from "@/lib/hotspots";
import { sourceKey } from "@/lib/policy-context";
import { getHomeLead } from "@/lib/reading-copy";

const SECTIONS = ["政策", "行业", "评级", "观点", "学术", "其他"];
const MAIN_LIMIT = 3;
const EDITION_LIMIT = 12;
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
});

// Publication timestamps retain their original offsets; report days use Shanghai time.
export function publicationDay(timestamp: string): string {
  return Number.isFinite(Date.parse(timestamp)) ? dayFormat.format(new Date(timestamp)) : "";
}

function toItem(content: ContentItem): DailyReportItem {
  return {
    id: content.id,
    title: content.titleZh || content.title,
    summary: content.summaryZh || content.summary,
    lead: getHomeLead(content),
    sourceName: content.sourceName,
    contentType: content.contentType,
    region: content.region,
    publishedAt: content.publishedAt,
    score: content.pipeline?.score,
    ...(content.recommended && content.pipeline?.scorePass && content.recommendReason?.trim()
      ? { recommendReason: content.recommendReason.trim() } : {}),
  };
}

function byImportance(a: ContentItem, b: ContentItem): number {
  const selected = (item: ContentItem) => Number(item.recommended === true && item.pipeline?.scorePass === true);
  return selected(b) - selected(a) || (b.pipeline?.score ?? 0) - (a.pipeline?.score ?? 0)
    || Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.id.localeCompare(b.id);
}

function isHighlight(item: DailyReportItem): boolean {
  // Only toItem's existing curated reason grants a focus slot; do not fill a quota.
  return !!item.recommendReason;
}

// Story membership is not proof of the same occurrence: preserve later developments.
function occurrenceKeys(contents: readonly ContentItem[], stories: readonly StoryCluster[]) {
  const parents = new Map(contents.map(item => [item.id, item.id]));
  const root = (id: string): string => {
    const parent = parents.get(id)!;
    if (parent === id) return id;
    const resolved = root(parent); parents.set(id, resolved); return resolved;
  };
  const join = (a: string, b: string) => {
    if (parents.has(a) && parents.has(b)) parents.set(root(b), root(a));
  };
  const urls = new Map<string, string>();
  for (const item of contents) {
    const url = sourceKey(item.articleUrl || "");
    if (!url || new URL(url).pathname === "/") continue;
    const prior = urls.get(url);
    if (prior) join(prior, item.id); else urls.set(url, item.id);
  }
  for (const story of stories) {
    for (const relation of story.relations) {
      if (story.memberIds.includes(relation.memberId) && relation.relation === "SAME_OCCURRENCE" && relation.confidence >= 0.92)
        join(story.rootId, relation.memberId);
    }
  }
  return new Map(contents.map(item => [item.id, root(item.id)]));
}

function uniqueItems(items: ContentItem[], keys: Map<string, string>): ContentItem[] {
  const seen = new Set<string>();
  return items.slice().sort(byImportance).filter(item => {
    const key = keys.get(item.id) || item.id;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}

function eligibleAt(contents: readonly ContentItem[], at: Date): ContentItem[] {
  return contents.filter(item => isFeedEligible(item) && publicationDay(item.publishedAt)
    && Date.parse(item.publishedAt) <= at.getTime());
}

export function buildDailyReport(
  contents: ContentItem[],
  stories: StoryCluster[],
  generatedAt: Date,
): DailyReport {
  if (!Number.isFinite(generatedAt.getTime())) throw new Error("Invalid daily generation time");
  const eligibleContents = eligibleAt(contents, generatedAt);
  const dates = eligibleContents.map((item) => publicationDay(item.publishedAt)).sort();
  const date = dates[dates.length - 1] || publicationDay(generatedAt.toISOString());
  const dayItems = eligibleContents.filter((item) => publicationDay(item.publishedAt) === date);
  const keys = occurrenceKeys(eligibleContents, stories);
  const pool = uniqueItems(dayItems, keys).slice(0, EDITION_LIMIT);

  const grouped = new Map<string, ContentItem[]>();
  for (const item of pool) {
    const label = SECTIONS.includes(item.contentType) ? item.contentType : "其他";
    const bucket = grouped.get(label) || [];
    bucket.push(item);
    grouped.set(label, bucket);
  }

  const sections: DailyReportSection[] = [...grouped.entries()]
    .map(([label, items]) => ({
      label,
      items: items.map(toItem),
    }))
    .sort((a, b) => SECTIONS.indexOf(a.label) - SECTIONS.indexOf(b.label));

  const highlights = pool.map(toItem).filter(isHighlight).slice(0, MAIN_LIMIT);

  const displayedKeys = new Set(pool.map(item => keys.get(item.id)));
  const storyClusters = selectHotspots(stories, eligibleContents, generatedAt)
    .filter(story => publicationDay(story.latestPublishedAt) === date
      && !story.memberIds.some(id => displayedKeys.has(keys.get(id))))
    .slice(0, Math.min(3, EDITION_LIMIT - pool.length));

  const reportStories: DailyReportItem[] = storyClusters.map((story) => ({
    id: story.id,
    eventId: story.rootId,
    title: story.title,
    summary: story.digest || story.latest,
    sourceName: `${story.participants.length}组发布网站`,
    contentType: "热点故事",
    region: "",
    publishedAt: story.latestPublishedAt,
  }));

  return {
    editionVersion: 2,
    date,
    generatedAt: generatedAt.toISOString(),
    highlights,
    sections,
    stories: reportStories,
  };
}

// Recheck existing editions against current public eligibility without adding new members.
export function sanitizeDailyReport(report: DailyReport, contents: ContentItem[], stories: StoryCluster[]): DailyReport {
  const at = new Date(report.generatedAt);
  const eligible = eligibleAt(contents, at).filter(item => publicationDay(item.publishedAt) === report.date);
  const keys = occurrenceKeys(eligible, stories), byId = new Map(eligible.map(item => [item.id, item]));
  const members = [...report.highlights, ...report.sections.flatMap(section => section.items)]
    .flatMap(item => byId.has(item.id) ? [byId.get(item.id)!] : []);
  const canonical = new Map(uniqueItems(members, keys).slice(0, EDITION_LIMIT).map(item => [keys.get(item.id), item]));
  const resolve = (items: DailyReportItem[]) => uniqueItems(items.flatMap(item => {
    const representative = canonical.get(keys.get(item.id));
    return representative ? [representative] : [];
  }), keys).map(toItem);
  const highlights = resolve(report.highlights).filter(isHighlight).slice(0, MAIN_LIMIT);
  const seen = new Set<string>();
  const sections: DailyReportSection[] = report.sections.flatMap(section => {
    const items = resolve(section.items).filter(item => {
      const key = keys.get(item.id)!;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
    return items.length ? [{ label: section.label, items }] : [];
  });
  const selected = new Set([...highlights, ...sections.flatMap(section => section.items)].map(item => keys.get(item.id)));
  const validHotspots = new Map(selectHotspots(stories, contents, at).map(story => [story.id, story]));
  const seenStories = new Set<string>();
  const hot = report.stories.flatMap(entry => {
    const story = validHotspots.get(entry.id);
    if (!story || seenStories.has(story.id) || publicationDay(story.latestPublishedAt) !== report.date
      || story.memberIds.some(id => selected.has(keys.get(id)))) return [];
    seenStories.add(story.id);
    return [{ ...entry, eventId: story.rootId, title: story.title, summary: story.digest,
      sourceName: `${story.participants.length}组发布网站`, publishedAt: story.latestPublishedAt }];
  }).slice(0, Math.min(3, Math.max(0, EDITION_LIMIT - selected.size)));
  return { ...report, highlights, sections, stories: hot };
}

// API sections remain a complete inventory; the reading view renders each event once.
export function dailyReadingSections(report: DailyReport): DailyReportSection[] {
  const seen = new Set(report.highlights.map(item => item.id));
  return report.sections.flatMap(section => {
    const items = section.items.filter(item => {
      if (seen.has(item.id)) return false;
      seen.add(item.id); return true;
    });
    return items.length ? [{ ...section, items }] : [];
  });
}
