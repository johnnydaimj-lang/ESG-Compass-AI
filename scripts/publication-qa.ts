import { readFileSync } from "node:fs";
import { isFeedEligible } from "../lib/feed-policy";
import type { ContentItem } from "../lib/contracts/content";
import { buildDailyReport } from "../lib/pipeline/daily";

const read = (name: string) => JSON.parse(readFileSync(`data/publication/${name}.json`, "utf8"));
const contents: ContentItem[] = read("contents");
const daily = read("daily");
const status = read("status");
const date = (value: string | Date) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date(value));
const latest = (items: ContentItem[]) => items.map(x => date(x.publishedAt)).sort().at(-1) || "";
const visible = contents.filter(isFeedEligible);
const selected = contents.filter(x => x.recommended);
const yesterday = date(new Date(Date.now() - 86_400_000));
const errors: string[] = [];
if (latest(contents) < yesterday || latest(visible) < yesterday) errors.push(`freshness: need ${yesterday}`);
if (new Set(contents.map(x => x.id)).size !== contents.length) errors.push("duplicate content IDs");
if (!selected.length) errors.push("no recommended items");
for (const item of selected) {
  const title = item.titleZh || "";
  const summary = (item.summaryZh || "").trim();
  if (!/[\u3400-\u9fff]/u.test(title) || !/[\u3400-\u9fff]/u.test(summary)
    || [...summary].length > 300 || !/[。！？!?]$/.test(summary)
    || /&(?:#\d+|#x[\da-f]+|[a-z]+);|\[\.\.\.\]|\[…\]|…|\.\.\./i.test(summary)) {
    errors.push(`recommended quality: ${item.id}`);
  }
}
const expectedDaily = buildDailyReport(contents, read("stories"), new Date(daily.generatedAt));
if (daily.date !== latest(visible) || !daily.sections?.some((section: { items: unknown[] }) => section.items?.length)) errors.push("daily date or empty sections");
// Focus slots require a genuine curated reason. A quiet day must not force a
// promotion; compare with the same editorial builder to catch lost/fake slots.
if (JSON.stringify(daily.highlights) !== JSON.stringify(expectedDaily.highlights)) errors.push("daily highlights differ from eligible curated items");
console.log(JSON.stringify({ raw: status.rawCount, published: contents.length, visible: visible.length,
  selected: selected.length, stories: read("stories").length, hotspots: status.hotStoryCount,
  latest: latest(contents), visibleLatest: latest(visible), daily: daily.date,
  failedSources: status.sourceRuns?.filter((x: { state: string }) => x.state === "failed").length,
  warnings: status.warnings, errors }, null, 2));
if (errors.length) process.exitCode = 1;
