import type { ContentItem } from "@/lib/contracts/content";
import {
  hasEditorialFirstPerson,
  hasMetaSummaryCommentary,
  isTitleEcho,
} from "@/lib/pipeline/summary-quality";
import { isPeriodicRoundupTitle } from "@/lib/roundup-policy";
import { isProceduralConferenceNews } from "@/lib/conference-policy";

// 公开列表硬门槛：低分、摘要缺失或仅复述标题的内容不进入首页、知识专区、日报或公开 API。
// 多源转载只用于聚类与热度，不得绕过质量门槛。
export const MIN_FEED_SCORE = 30;
export const MAX_FEED_SUMMARY_LENGTH = 300;

function hasChinese(value: string): boolean {
  return /[\u3400-\u9fff]/u.test(value);
}

export function storyKey(item: ContentItem): string {
  return item.pipeline?.storyId || item.id;
}

export function buildStorySourceCounts(items: readonly ContentItem[]): Map<string, number> {
  const sets = new Map<string, Set<string>>();
  for (const item of items) {
    const key = storyKey(item);
    if (!sets.has(key)) sets.set(key, new Set());
    if (item.sourceName) sets.get(key)!.add(item.sourceName);
  }
  const counts = new Map<string, number>();
  for (const [key, set] of sets) counts.set(key, set.size);
  return counts;
}

export function isFeedEligible(item: ContentItem): boolean {
  if (item.publicationHold) return false;
  if (item.pipeline?.scoreStatus === "unavailable") return false;
  const score = item.pipeline?.score;
  if (typeof score !== "number" || !Number.isInteger(score) || score < MIN_FEED_SCORE || score > 100) return false;
  const title = String(item.titleZh || item.title || "").trim();
  const summary = String(item.summaryZh || item.summary || "").trim();
  return !isPeriodicRoundupTitle(item.title)
    && !isPeriodicRoundupTitle(item.titleZh || "")
    && !isProceduralConferenceNews(`${item.title} ${item.titleZh || ""}`, summary)
    && summary.length >= 20
    && summary.length <= MAX_FEED_SUMMARY_LENGTH
    && hasChinese(title)
    && hasChinese(summary)
    && !isTitleEcho(title, summary)
    && !hasEditorialFirstPerson(summary)
    && !hasMetaSummaryCommentary(summary);
}

// 同一故事簇只展示一张卡片；优先精选，再优先最早发布，最后取更高分。
export function collapseByStory(items: ContentItem[]): ContentItem[] {
  const byStory = new Map<string, ContentItem>();
  for (const item of items) {
    const key = storyKey(item);
    const current = byStory.get(key);
    if (!current) {
      byStory.set(key, item);
      continue;
    }
    const itemScore = item.pipeline?.score ?? 0;
    const currentScore = current.pipeline?.score ?? 0;
    const preferItem =
      (Boolean(item.recommended) && !current.recommended) ||
      (Boolean(item.recommended) === Boolean(current.recommended) &&
        (item.publishedAt < current.publishedAt ||
          (item.publishedAt === current.publishedAt && itemScore > currentScore)));
    if (preferItem) byStory.set(key, item);
  }
  return Array.from(byStory.values()).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
