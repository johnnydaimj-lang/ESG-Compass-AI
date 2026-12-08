import { createHash } from "node:crypto";
import type { ContentItem } from "../contracts/content";
import { sourceKey } from "../policy-context";

export interface ScoringBaseline {
  version: "forward-only-v1";
  cutoverAt: string;
  contentIds: string[];
  articleUrls: string[];
  hash: string;
}
export interface ScoringAssignment {
  contentId: string;
  articleUrl: string;
  cohort: "legacy" | "candidate" | "hold";
  modelVersion: string | null;
  reason: string;
}
const LEGACY = "legacy-selection";
function articleIdentity(item: ContentItem): string {
  const key = sourceKey(item.articleUrl || item.sourceUrl || "");
  if (!key) return "";
  const url = new URL(key);
  return url.pathname === "/" && !url.search ? "" : key;
}
const validTime = (value: unknown): value is string => typeof value === "string"
  && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
function baselineHash(value: Omit<ScoringBaseline, "hash">): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
/** Call only at actual activation. A preview baseline must never become the cutover inventory. */
export function createScoringBaseline(items: readonly ContentItem[], cutoverAt: string): ScoringBaseline {
  if (!validTime(cutoverAt)) throw new Error("Invalid scoring cutover time");
  const baseline: Omit<ScoringBaseline, "hash"> = { version: "forward-only-v1", cutoverAt,
    contentIds: [...new Set(items.map(i => i.id))].sort(),
    articleUrls: [...new Set(items.map(articleIdentity).filter(Boolean))].sort() };
  return { ...baseline, hash: baselineHash(baseline) };
}

/** New collection time is independent of publication/translation/last-fetch time. */
export function firstCollectionTime(item: ContentItem, known: readonly ContentItem[], observedAt: string): string | undefined {
  if (!validTime(observedAt)) throw new Error("Invalid observation time");
  const url = articleIdentity(item);
  const matches = known.filter(i => i.id === item.id || (!!url && articleIdentity(i) === url));
  if (matches.length) {
    const dates = matches.map(i => i.firstCollectedAt).filter(validTime).sort((a,b) => Date.parse(a)-Date.parse(b));
    return dates[0]; // Legacy records stay undated; do not fabricate a first-seen time today.
  }
  return observedAt;
}

/** Routing guard only: does not run a model, rewrite scores or activate production. */
export function assignScoringCohort(item: ContentItem, options: {
  baseline?: ScoringBaseline; candidateVersion: string; activationAt?: string;
  now: string; previous?: ScoringAssignment;
}): ScoringAssignment {
  const articleUrl = articleIdentity(item);
  const decision = (cohort: ScoringAssignment["cohort"], reason: string): ScoringAssignment => ({ contentId: item.id,
    articleUrl, cohort, modelVersion: cohort === "legacy" ? LEGACY : cohort === "candidate" ? options.candidateVersion : null, reason });
  if (options.previous) {
    if (options.previous.contentId !== item.id || options.previous.articleUrl !== articleUrl) return decision("hold", "assignment_identity_changed");
    return { ...options.previous }; // Retries, new prompts and rollback do not silently reassign history.
  }
  const baseline = options.baseline;
  if (!options.activationAt) return decision("legacy", "not_activated");
  if (!validTime(options.now) || !validTime(options.activationAt)) return decision("hold", "invalid_activation_clock");
  if (Date.parse(options.now) < Date.parse(options.activationAt)) return decision("legacy", "before_activation");
  if (!baseline || baseline.version !== "forward-only-v1" || baseline.cutoverAt !== options.activationAt
    || !Array.isArray(baseline.contentIds) || !Array.isArray(baseline.articleUrls)
    || !baseline.contentIds.every(id => typeof id === "string")
    || !baseline.articleUrls.every(url => typeof url === "string")) return decision("hold", "missing_activation_baseline");
  const { hash, ...unsigned } = baseline;
  if (hash !== baselineHash(unsigned)) return decision("hold", "baseline_integrity_failed");
  if (baseline.contentIds.includes(item.id) || (!!articleUrl && baseline.articleUrls.includes(articleUrl))) return decision("legacy", "known_before_activation");
  if (item.contentType !== "政策") return decision("legacy", "policy_only_rollout");
  if (!validTime(item.firstCollectedAt) || !validTime(item.publishedAt)) return decision("hold", "missing_trusted_dates");
  if (Date.parse(item.firstCollectedAt) < Date.parse(options.activationAt) || Date.parse(item.publishedAt) < Date.parse(options.activationAt)) return decision("legacy", "pre_cutover_or_backfill");
  if (Date.parse(item.firstCollectedAt) > Date.parse(options.now) || Date.parse(item.publishedAt) > Date.parse(options.now)) return decision("hold", "future_date");
  if (!articleUrl || /^(?:news\.google\.com|weixin\.sogou\.com)$/.test(new URL(articleUrl).hostname)) return decision("hold", "unresolved_article_identity");
  if (!options.candidateVersion.trim()) return decision("hold", "missing_candidate_version");
  return decision("candidate", "new_policy_after_activation");
}
