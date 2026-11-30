import { mkdirSync, writeFileSync } from "node:fs";
import { collectRssSource, collectWebpageSource, type SourceConfig } from "../../lib/pipeline/collect";
import { isWithinSourceScope } from "../../lib/pipeline/source-scope";
import manifest from "../../data/official-source-pilots.json";

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args[0] && !/^--source=[a-z0-9-]+$/.test(args[0]))) throw new Error("Only --source=<registered pilot id> is supported");
  const id = args[0]?.slice(9);
  const sources = (manifest.sources as SourceConfig[]).filter((source) => !id || source.id === id);
  if (!sources.length || sources.length > 3) throw new Error("Invalid pilot source selection");
  const hosts = ["www.fsa.go.jp", "www.sebi.gov.in", "www.xrb.govt.nz"];
  for (const source of sources) {
    const url = new URL(source.rssUrl || source.url);
    if (source.enabled !== false || !["rss", "webpage"].includes(source.type) || !Number.isInteger(source.limit) || source.limit! > 8 || source.limit! < 1
      || (source.maxArticleFetches ?? 0) > 5 || source.scope?.profile !== "esg-substantive-v1" || url.protocol !== "https:" || url.username || url.password || url.port || !hosts.includes(url.hostname)) throw new Error("Pilot manifest exceeds constraints");
  }
  const results = [];
  // Serial sources make timeout/rate symptoms attributable; adapters retain their own bounded metadata budget.
  for (const source of sources) {
    try {
      const items = source.type === "rss" ? await collectRssSource(source) : await collectWebpageSource(source);
      const scoped = items.filter((item) => isWithinSourceScope(item, source.scope));
      const articles = scoped.filter((item) => !/\/(?:climate-alerts|xrb-update|accounting-alerts|audit-and-assurance-alerts|latest-news-xrb)\/?$/i.test(new URL(item.articleUrl || source.url).pathname));
      results.push({ sourceId: source.id, region: source.region, status: articles.length ? "candidate_articles_need_review" : "empty_or_index_only_needs_review",
        collected: items.length, scoped: scoped.length, candidateArticles: articles.map((item) => ({ title: item.title, url: item.articleUrl, publishedAt: item.publishedAt })), excludedIndexes: scoped.length - articles.length });
    } catch (error) { results.push({ sourceId: source.id, region: source.region, status: "fetch_failed", error: error instanceof Error ? error.message : "Unknown failure" }); }
  }
  const report = { checkedAt: new Date().toISOString(), mode: "manual_pilot_only", sources: results, sourceEnableWrites: 0, publicationWrites: 0, scoringCalls: 0 };
  mkdirSync("data/evaluation/official-source-pilots", { recursive: true });
  const path = `data/evaluation/official-source-pilots/${report.checkedAt.replace(/[:.]/g, "-")}.json`;
  writeFileSync(path, JSON.stringify(report, null, 2) + "\n"); console.log(JSON.stringify({ ...report, report: path }, null, 2));
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Official pilot failed"); process.exitCode = 1; });
