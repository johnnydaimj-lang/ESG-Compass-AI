import { createHash } from "node:crypto";
import { load } from "cheerio";
import type { ContentItem } from "../contracts/content";
import { sourceKey } from "../policy-context";
import { extractArticleMetadata } from "../pipeline/collect";
import registry from "../../data/primary-source-registry.json";

export interface PrimaryCandidate { url: string; publisherId: string; discoveredFrom: string[]; contentIds: string[] }
export function registeredPrimaryUrl(value: string) {
  const key = sourceKey(value);
  if (!key) return;
  const url = new URL(key);
  if (url.protocol !== "https:" || url.port || url.pathname === "/" || /\.(xml|rss)$/i.test(url.pathname)) return;
  const publisher = registry.publishers.find((item) => item.hosts.includes(url.hostname) && item.pathPrefixes.some((prefix) => url.pathname.startsWith(prefix)));
  // Canonical keys are for deduplication. Preserve a real trailing slash for HTTP requests.
  if (new URL(value).pathname.endsWith("/") && !url.pathname.endsWith("/")) url.pathname += "/";
  return publisher ? { url: url.toString(), publisher } : undefined;
}
export function primaryCandidates(contents: readonly ContentItem[], seeds: readonly { sourceUrl: string; id: string; origin?: "knowledge-reference" | "reviewed-policy-reference"; contentId?: string }[] = []) {
  const candidates = new Map<string, PrimaryCandidate>();
  const add = (value: string, origin: string, contentId?: string) => {
    const match = registeredPrimaryUrl(value); if (!match) return;
    const key = sourceKey(match.url);
    const item = candidates.get(key) || { url: match.url, publisherId: match.publisher.id, discoveredFrom: [], contentIds: [] };
    if (!item.discoveredFrom.includes(origin)) item.discoveredFrom.push(origin);
    if (contentId && !item.contentIds.includes(contentId)) item.contentIds.push(contentId);
    candidates.set(key, item);
  };
  // Raw collection membership is not publication eligibility, confirmed relevance or a policy relation.
  for (const content of contents) {
    if (content.contentType !== "政策" || !/ESG Today/i.test(content.sourceName)) continue;
    for (const ref of content.sourceRefs || []) add(ref.sourceUrl, `sourceRefs:${content.id}`, content.id);
  }
  for (const seed of seeds) add(seed.sourceUrl, `${seed.origin || "knowledge-reference"}:${seed.id}`, seed.contentId);
  return [...candidates.values()];
}
export function primaryOptions(args: string[]) {
  if (args.some((arg) => !["--fetch", "--reference-seeds"].includes(arg) && !/^--max=[1-6]$/.test(arg)) || new Set(args).size !== args.length || args.filter((arg) => arg.startsWith("--max=")).length > 1) throw new Error("Only --fetch, --reference-seeds and --max=1..6 are accepted");
  return { fetch: args.includes("--fetch"), referenceSeeds: args.includes("--reference-seeds"), max: Number(args.find((arg) => arg.startsWith("--max="))?.slice(6) || 3) };
}
export async function fetchPrimaryCandidate(candidate: PrimaryCandidate, fetcher: typeof fetch = fetch, now = Date.now()) {
  const match = registeredPrimaryUrl(candidate.url);
  if (!match || match.publisher.id !== candidate.publisherId) throw new Error("Unregistered primary candidate");
  const common = { url: match.url, publisherId: candidate.publisherId, discoveredFrom: candidate.discoveredFrom, contentIds: candidate.contentIds,
    documentRole: "unverified", scoreStatus: "not_scored", reviewStatus: "pending_review" };
  const limit = 2 * 1024 * 1024;
  try {
    const response = await fetcher(match.url, { redirect: "manual", signal: AbortSignal.timeout(15_000), headers: { "User-Agent": "ESG-Compass/2.0 (+https://esg-compass-ai.vercel.app)", Accept: "text/html,application/xhtml+xml" } });
    if ([429, 503].includes(response.status)) { await response.body?.cancel(); return { ...common, status: "rate_limited", httpStatus: response.status }; }
    if (!response.ok || response.status >= 300) { await response.body?.cancel(); return { ...common, status: "http_failed_or_redirect", httpStatus: response.status }; }
    if (!/^text\/html\b|^application\/xhtml\+xml\b/i.test(response.headers.get("content-type") || "")) { await response.body?.cancel(); return { ...common, status: "unsupported_document_type", httpStatus: response.status }; }
    if (Number(response.headers.get("content-length")) > limit) { await response.body?.cancel(); throw new Error("Document exceeds 2MB"); }
    const reader = response.body?.getReader(); if (!reader) throw new Error("Empty document body");
    const chunks: Uint8Array[] = []; let length = 0;
    while (true) { const chunk = await reader.read(); if (chunk.done) break; length += chunk.value.byteLength;
      if (length > limit) { await reader.cancel(); throw new Error("Document exceeds 2MB"); } chunks.push(chunk.value); }
    const html = Buffer.concat(chunks).toString("utf8"); const $ = load(html);
    $("script,style,nav,header,footer,aside,form").remove();
    const main = $("main,article,#main,#content").first();
    const body = (main.length ? main.text() : $("body").text()).replace(/\s+/g, " ").trim();
    const metadata = extractArticleMetadata(html, now);
    if (!metadata.title || body.length < 200 || /just a moment|access denied|attention required|captcha/i.test(metadata.title)) return { ...common, status: "insufficient_article_content", httpStatus: response.status };
    return { ...common, status: "fetched_needs_review", httpStatus: response.status, title: metadata.title,
      publishedAt: metadata.publishedAt || null, publisherLabel: match.publisher.name,
      htmlSha256: createHash("sha256").update(html).digest("hex"), textSha256: createHash("sha256").update(body).digest("hex"),
      excerpt: body.slice(0, 280), characters: body.length, missingPublicationDate: !metadata.publishedAt,
      requiredReview: ["issuer and original document role", "exact event/document/version relevance", "publication versus update/effective dates", "ESG substance and scope", "independent scoring before any publication"] };
  } catch (error) { return { ...common, status: "fetch_failed", error: error instanceof Error ? error.message : "Unknown failure" }; }
}
