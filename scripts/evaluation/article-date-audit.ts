import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import type { ContentItem } from "../../lib/contracts/content";
import { isFeedEligible } from "../../lib/feed-policy";
import { sourceKey } from "../../lib/policy-context";

if (process.argv.length > 2) throw new Error("Offline audit accepts no arguments and never rewrites publication data.");
const text = readFileSync("data/publication/contents.json", "utf8");
const contents = JSON.parse(text) as ContentItem[];
const groups = new Map<string, ContentItem[]>();
for (const item of contents) {
  const key = sourceKey(item.articleUrl || "");
  if (!key) continue;
  const url = new URL(key);
  if (url.pathname === "/" || ["news.google.com", "weixin.sogou.com"].includes(url.hostname)) continue;
  const identity = `${key}\n${item.title.normalize("NFKC").replace(/\s+/g, " ").trim()}`;
  const group = groups.get(identity) || [];
  group.push(item); groups.set(identity, group);
}
const candidates = [...groups.values()].filter((items) => new Set(items.map((item) => item.publishedAt.slice(0, 10))).size > 1)
  .map((items) => ({ articleUrl: sourceKey(items[0].articleUrl!), title: items[0].title,
    records: items.map((item) => ({ id: item.id, publishedAt: item.publishedAt, publicEligible: isFeedEligible(item) })),
    status: "needs_source_date_review", reason: "Same article URL and title have different recorded publication days; not proof of error or a new milestone." }));
const report = { checkedAt: new Date().toISOString(), mode: "offline_integrity_only", snapshotSha256: createHash("sha256").update(text).digest("hex"),
  records: contents.length, candidateGroups: candidates.length,
  groupsWithPublicRecords: candidates.filter((group) => group.records.some((item) => item.publicEligible)).length,
  candidates, publicationWrites: 0, networkRequests: 0 };
mkdirSync("data/evaluation/article-dates", { recursive: true });
const path = `data/evaluation/article-dates/${report.checkedAt.replace(/[:.]/g, "-")}.json`;
writeFileSync(path, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ ...report, candidates: undefined, report: path }, null, 2));
