export interface DiscoveryTaskDraft {
  id: string;
  topic: string;
  provider: "google-news-rss";
  enabled: false;
  reviewStatus: "draft";
  cadence: "daily";
  lookbackDays: number;
  maxCandidates: number;
  maxEvidenceFetches: number;
  paidBudget: 0;
  queries: { locale: "en-US" | "en-GB" | "zh-CN"; text: string }[];
  evidenceRequirements: string[];
}
export interface DiscoveryDraftPlan { version: 1; tasks: DiscoveryTaskDraft[] }
const fields = ["id", "topic", "provider", "enabled", "reviewStatus", "cadence", "lookbackDays", "maxCandidates", "maxEvidenceFetches", "paidBudget", "queries", "evidenceRequirements"];
const locales = { "en-US": { hl: "en-US", gl: "US", ceid: "US:en" }, "en-GB": { hl: "en-GB", gl: "GB", ceid: "GB:en" }, "zh-CN": { hl: "zh-CN", gl: "CN", ceid: "CN:zh-Hans" } };
const nonempty = (v: unknown): v is string => typeof v === "string" && !!v.trim();
const bounded = (v: number, max: number) => Number.isInteger(v) && v > 0 && v <= max;

// This is a preview contract, never an alternate ingestion/publication entry point.
export function compileDiscoveryDraft(plan: DiscoveryDraftPlan) {
  if (plan.version !== 1 || Object.keys(plan).some((key) => !["version", "tasks"].includes(key))
    || !Array.isArray(plan.tasks) || !plan.tasks.length || plan.tasks.length > 6) throw new Error("Invalid discovery draft plan");
  const ids = new Set<string>();
  return plan.tasks.map((task) => {
    if (!task || Object.keys(task).some((key) => !fields.includes(key)) || !nonempty(task.id) || !/^[a-z0-9-]+$/.test(task.id) || ids.has(task.id)
      || !nonempty(task.topic) || task.provider !== "google-news-rss" || task.enabled !== false || task.reviewStatus !== "draft" || task.cadence !== "daily"
      || !bounded(task.lookbackDays, 30) || !bounded(task.maxCandidates, 20) || !bounded(task.maxEvidenceFetches, 5)
      || task.maxEvidenceFetches > task.maxCandidates || task.paidBudget !== 0
      || !Array.isArray(task.queries) || !task.queries.length || task.queries.length > 4
      || !Array.isArray(task.evidenceRequirements) || !task.evidenceRequirements.length || !task.evidenceRequirements.every(nonempty)) throw new Error(`Invalid/broadened discovery task: ${task?.id}`);
    ids.add(task.id);
    const queries = task.queries.map((query) => {
      if (!query || Object.keys(query).some((key) => !["locale", "text"].includes(key)) || !Object.hasOwn(locales, query.locale)
        || !nonempty(query.text) || query.text.length > 800 || /\bwhen\s*:/i.test(query.text)) throw new Error(`Invalid query: ${task.id}`);
      const locale = locales[query.locale];
      const url = new URL("https://news.google.com/rss/search");
      url.search = new URLSearchParams({ q: `${query.text} when:${task.lookbackDays}d`, ...locale }).toString();
      return { locale: query.locale, query: query.text, url: url.toString() };
    });
    return { taskId: task.id, topic: task.topic, status: "draft_not_scheduled", sharedTaskCaps: { candidates: task.maxCandidates, evidenceFetches: task.maxEvidenceFetches },
      lookbackDays: task.lookbackDays, queries, evidenceRequirements: task.evidenceRequirements,
      publicationPath: "scope → source/date evidence → deduplication → existing dual-score and public-quality gates; not implemented by this preview" };
  });
}
