// 综合门户上游溯源：从门户 RSS 正文中提取上游候选链接，写入 sourceRefs，须另行核验。
// 目前先接入 ESG Today，后续可通过 PORTALS 扩展其他门户。

import Parser from "rss-parser";
import { readStoredContents as readPublishedContents, writePublishedContents } from "@/lib/publication-store";
import { extractUpstreamLinks } from "@/lib/upstream";
import { sourceKey } from "@/lib/policy-context";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { load } from "cheerio";
import { isEditorialReferenceUrl } from "@/lib/reference-links";

interface PortalConfig {
  id: string;
  sourceMatch: string;
  rssUrl: string;
}

const PORTALS: PortalConfig[] = [
  {
    id: "europawire-eca-green-audit",
    sourceMatch: "EuropaWire 审计新闻稿分发",
    rssUrl: "https://news.europawire.eu/?s=NGEU+green+bonds&feed=rss2",
  },
  {
    id: "guardian-climate",
    sourceMatch: "卫报气候专题",
    rssUrl: "https://www.theguardian.com/environment/climate-crisis/rss",
  },
  {
    id: "dialogue-earth-zh",
    sourceMatch: "对话地球中文",
    rssUrl: "https://dialogue.earth/zh/feed/",
  },
  {
    id: "esgtoday",
    sourceMatch: "ESG Today",
    rssUrl: "https://www.esgtoday.com/feed/",
  },
  {
    id: "bhrrc",
    sourceMatch: "Business & Human Rights",
    rssUrl: "https://www.business-humanrights.org/en/feeds/latest-news/3/",
  },
];

function normalizeUrl(value: string): string {
  return sourceKey(value) || value.trim();
}

function normalizeTitle(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const sourceFilter = process.argv.find((arg) => arg.startsWith("--source="))?.split("=")[1];
  const contents = readPublishedContents();
  const queuePath = "data/knowledge-monitor/primary-source-queue.json";
  const previous = existsSync(queuePath) ? JSON.parse(readFileSync(queuePath, "utf8")) : { candidates: [] };
  const candidates = new Map<string, Record<string, unknown>>(
    previous.candidates.map((entry: Record<string, unknown>) => [String(entry.id), entry]));
  let articleFetches = 0;
  let scanned = 0;
  let matched = 0;
  let updated = 0;
  let refsAdded = 0;
  let withoutLinks = 0;

  for (const portal of PORTALS) {
    if (sourceFilter && portal.id !== sourceFilter) continue;
    const parser = new Parser({ timeout: 30_000 });
    let feed: Awaited<ReturnType<typeof parser.parseURL>>;
    try {
      feed = await parser.parseURL(portal.rssUrl);
    } catch (error) {
      process.stderr.write(
        `[trace-upstream] ${portal.id} feed failed: ${error instanceof Error ? error.message : String(error)}\n`
      );
      if (portal.id !== "esgtoday") continue;
      feed = { items: [] } as Awaited<ReturnType<typeof parser.parseURL>>;
    }
    const byUrl = new Map<string, (typeof feed.items)[number]>();
    const byTitle = new Map<string, (typeof feed.items)[number]>();
    for (const rssItem of feed.items) {
      if (rssItem.link) byUrl.set(normalizeUrl(rssItem.link), rssItem);
      if (rssItem.title) byTitle.set(normalizeTitle(rssItem.title), rssItem);
    }

    for (const item of [...contents].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))) {
      if (!item.sourceName.includes(portal.sourceMatch)) continue;
      if (portal.id === "esgtoday" && Date.parse(item.publishedAt) < Date.now() - 31 * 86400000) continue;
      scanned += 1;
      const articleUrl = item.articleUrl || item.sourceUrl;
      const rssItem =
        byUrl.get(normalizeUrl(articleUrl)) || byTitle.get(normalizeTitle(item.title));
      if (!rssItem && portal.id !== "esgtoday") continue;
      matched += 1;
      let html = rssItem?.["content:encoded"] || rssItem?.content || "";
      const queueId = item.id + ":" + sourceKey(articleUrl);
      const lastAttempt = Date.parse(String(candidates.get(queueId)?.lastAttemptAt || ""));
      let articleAttempted = false;
      // Feed retention and short RSS excerpts must not prevent original-source discovery.
      if (portal.id === "esgtoday" && articleFetches < 8
        && (!Number.isFinite(lastAttempt) || Date.now() - lastAttempt > 86400000)) {
        articleFetches += 1;
        articleAttempted = true;
        try {
          const response = await fetch(articleUrl, { signal: AbortSignal.timeout(15000) });
          if (response.ok) {
            const $ = load(await response.text());
            $("nav,header,footer,aside,script,style,.widget,.sharedaddy,.code-block,.adsbygoogle").remove();
            html += $("article .entry-content,article .post-content,article").first().html() || "";
          }
        } catch { /* retain feed evidence and retry on a later scan */ }
      }
      const refs = extractUpstreamLinks(html, articleUrl, { max: portal.id === "esgtoday" ? 12 : 3 });
      if (portal.id === "esgtoday") {
        const id = queueId;
        const prior = candidates.get(id);
        const urls = [...new Set([...(Array.isArray(prior?.candidateUrls) ? prior.candidateUrls : []), ...refs.map((ref) => ref.sourceUrl)])];
        candidates.set(id, { ...prior, id, contentId: item.id, discoveryUrl: articleUrl,
          title: item.titleZh || item.title, candidateUrls: urls,
          status: prior?.status || "pending_primary_review",
          ...(articleAttempted ? { lastAttemptAt: new Date().toISOString() } : {}),
          nextAction: "核实同一事件的发布机构原文；独立改写与评分，登记primary-adoptions.json；验证并接入官方采集入口。",
        });
      }
      if (refs.length === 0) {
        withoutLinks += 1;
        continue;
      }
      const existing = new Map(
        (item.sourceRefs || []).filter(ref => isEditorialReferenceUrl(ref.sourceUrl)).map((ref) => [normalizeUrl(ref.sourceUrl), ref])
      );
      let itemAdded = 0;
      let itemChanged = existing.size !== (item.sourceRefs || []).length;
      for (const ref of refs) {
        const key = normalizeUrl(ref.sourceUrl);
        const current = existing.get(key);
        if (current) {
          if (current.sourceName !== ref.sourceName || current.title !== ref.title) {
            current.sourceName = ref.sourceName;
            current.title = ref.title;
            itemChanged = true;
          }
          continue;
        }
        // The report's timestamp is not the linked document's publication date.
        existing.set(key, { ...ref });
        itemAdded += 1;
        itemChanged = true;
      }
      if (!itemChanged) continue;
      item.sourceRefs = Array.from(existing.values()).slice(0, 5);
      refsAdded += itemAdded;
      updated += 1;
      if (dryRun) {
        process.stdout.write(
          `${item.id} | ${item.title.slice(0, 60)}\n`
          + refs.map((ref) => `  + ${ref.sourceName} | ${ref.sourceUrl}`).join("\n")
          + "\n"
        );
      }
    }
  }

  if (!dryRun) {
    writePublishedContents(contents);
    mkdirSync("data/knowledge-monitor", { recursive: true });
    writeFileSync(queuePath, JSON.stringify({ version: 1, candidates: [...candidates.values()] }, null, 2) + "\n");
  }
  process.stdout.write(
    `upstream traced (${dryRun ? "dry-run" : "write"}): scanned=${scanned} matched=${matched} `
    + `updated=${updated} refsAdded=${refsAdded} withoutLinks=${withoutLinks}\n`
  );
}

main().catch((error) => {
  process.stderr.write(`[trace-upstream] failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});

export {};
