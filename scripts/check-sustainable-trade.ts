import { readFileSync } from "node:fs";
import { collectRssSource, type SourceConfig } from "../lib/pipeline/collect";
const config = JSON.parse(readFileSync("data/sources.json", "utf8"));
const source: SourceConfig = config.sources.find((x: SourceConfig) => x.id === "eu-trade-sustainable");
async function main() {
const items = await collectRssSource(source);
console.log(JSON.stringify(items.map(x => ({ id: x.id, title: x.title, summary: x.summary, url: x.articleUrl, date: x.publishedAt })), null, 2));
if (!items.some(x => x.articleUrl?.includes("caseId=2927"))) throw new Error("AD768 missing from current official feed");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
