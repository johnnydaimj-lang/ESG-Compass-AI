import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { load } from "cheerio";
import type { PrimaryAdoption } from "../lib/primary-adoption";
import type { ContentItem } from "../lib/contracts/content";
import { scoreMaterialWithLlm } from "../lib/pipeline/llm";
import { decideSelection } from "../lib/pipeline/score";
import type { SourceConfig } from "../lib/pipeline/collect";
import { sourceTierFor } from "../lib/pipeline/collect";
import { sourceKey } from "../lib/policy-context";

async function main() {
  const path = process.argv.find((arg) => arg.startsWith("--review="))?.slice(9);
  if (!path) throw new Error("--review=<reviewed primary adoption JSON> required");
  const adoption: PrimaryAdoption = JSON.parse(readFileSync(path, "utf8"));
  const { sources } = JSON.parse(readFileSync("data/sources.json", "utf8")) as { sources: SourceConfig[] };
  const source = sources.find((entry) => entry.id === adoption.sourceId && entry.enabled !== false);
  const primary = adoption.primary;
  const url = new URL(primary.articleUrl || primary.sourceUrl);
  const original: ContentItem | undefined = JSON.parse(readFileSync("data/publication/contents.json", "utf8"))
    .find((item: ContentItem) => item.id === adoption.contentId);
  if (!source || !original || sourceKey(original.articleUrl || original.sourceUrl) !== sourceKey(adoption.discoveryUrl)
    || primary.id !== original.id || primary.sourceName !== source.name || primary.sourceUrl !== source.url
    || !adoption.evidenceLocator || !primary.body || !primary.titleZh || !primary.summaryZh
    || url.protocol !== "https:" || !source.primaryReviewHosts?.some((host) => url.hostname === host || url.hostname.endsWith("." + host))) {
    throw new Error("Reviewed original, primary text and enabled first-hand source required");
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(25000), redirect: "error" });
  if (!response.ok) throw new Error("Primary document fetch failed");
  const $ = load(await response.text());
  if (!$("h1").text().includes(primary.title)) throw new Error("Primary document title changed; re-review required");
  const material = { ...primary, content: primary, sourceId: source.id, sourceTier: sourceTierFor(source) };
  const runs = await scoreMaterialWithLlm(material);
  if (runs.some((run) => run.method === "unavailable")) throw new Error("Primary scoring unavailable; adoption deferred");
  const decision = decideSelection(runs, material.sourceTier);
  primary.pipeline = { score: decision.displayScore, scoreStatus: "scored", scorePass: false,
    scoreThreshold: decision.threshold, sourceTier: material.sourceTier,
    storyId: original.pipeline?.storyId || "primary-" + primary.id, heat: 0, tags: [],
    pipelineVersion: "primary-adoption-v1" };
  primary.recommended = false;
  primary.recommendReason = "";
  const destination = "data/primary-adoptions.json";
  const existing: PrimaryAdoption[] = existsSync(destination) ? JSON.parse(readFileSync(destination, "utf8")) : [];
  const next = [...existing.filter((entry) => entry.contentId !== adoption.contentId), adoption];
  adoption.archivedDiscovery = existing.find((entry) => entry.contentId === adoption.contentId)?.archivedDiscovery || original;
  writeFileSync(destination + ".tmp", JSON.stringify(next, null, 2) + "\n");
  renameSync(destination + ".tmp", destination);
  console.log(JSON.stringify({ adopted: primary.id, primaryUrl: url.href, score: decision.displayScore, sourceId: source.id }));
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
