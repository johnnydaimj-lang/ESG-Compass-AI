import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ContentItem } from "@/lib/contracts/content";
import type {
  HeatEvidence,
  HeatHistory,
  HeatPoint,
  PipelineStatus,
  PrefilterResult,
  PublicationBundle,
  RawMaterial,
  ScoreAxes,
  ScoreDecision,
  ScoreRun,
  SourceRunStatus,
  SourceTier,
  StoryCluster,
} from "@/lib/contracts/pipeline";
import { PIPELINE_VERSION } from "@/lib/contracts/pipeline";
import { clusterMaterials, type ClusterInput } from "@/lib/pipeline/cluster";
import { classifyContentType } from "@/lib/pipeline/classify";
import { CURATION_FLOOR, INCREMENTAL_LOOKBACK_HOURS, UNDERSTAND_FLOOR } from "@/lib/pipeline/config";
import { closeBrowserRender, collectBrowserRenderSource, collectCrossrefSource, collectEuPressCornerSource, collectRssSource, collectSecInvestreports, collectWebpageSource, collectWorldBankSource, isExcludedArticleUrl, isPlausiblePublishedDate, sourceTierFor, type SourceConfig } from "@/lib/pipeline/collect";
import { buildDailyReport } from "@/lib/pipeline/daily";
import { calculateHeat } from "@/lib/pipeline/heat";
import { selectHotspots } from "@/lib/hotspots";
import { firstCollectionTime } from "@/lib/pipeline/scoring-cohort";
import { prefilterMaterial } from "@/lib/pipeline/prefilter";
import { promptVersion, promptVersions } from "@/lib/pipeline/prompt";
import { toPublishedItem, type ProcessedMaterial } from "@/lib/pipeline/publication";
import { decideSelection, recommendReasonFor } from "@/lib/pipeline/score";
import { generateRecommendReasonsWithLlm, scoreMaterialWithLlm } from "@/lib/pipeline/llm";
import { structureMaterial } from "@/lib/pipeline/structure";
import { retainOriginalBody, retainPublicationHold, retainUnchangedEvaluation } from "@/lib/pipeline/material-body";
import { readingCopyBasis } from "@/lib/reading-copy";
import { cleanSummaryText, stableHash } from "@/lib/pipeline/text";
import { buildFallbackSources } from "@/lib/pipeline/source-fallback";
import { understandMaterial } from "@/lib/pipeline/understand";
import { isWithinSourceScope } from "@/lib/pipeline/source-scope";
import { readPipelineStatus, readStoredContents as readPublishedContents, writeDaily, writeHeatHistory, writePublicationBundle } from "@/lib/publication-store";

interface SourceFile {
  sources?: SourceConfig[];
}

type RunMode = "snapshot" | "live" | "llm";

// Prompt 文件参与版本哈希；顺序固定以便审计对比。
const PROMPT_NAMES = [
  "prefilter",
  "rules-esg",
  "safety",
  "selection-score",
  "recommend-reason",
  "content-understanding",
  "structure",
  "story-digest",
  "group-method",
  "group-definitions",
  "group-pair",
  "group-batch",
  "group-signal",
];

const root = process.cwd();
const legacyContentsFile = resolve(root, "data", "contents.json");
const sourcesFile = resolve(root, "data", "sources.json");
const mode = (process.argv.find((arg) => arg.startsWith("--mode="))?.split("=")[1] || "snapshot") as RunMode;
const preserveLegacySelection = !process.argv.includes("--no-preserve-selection");
const requestedSourceIds = process.argv.find((arg) => arg.startsWith("--source-ids="))?.slice("--source-ids=".length).split(",").filter(Boolean);

function readJson<T>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function findSource(item: ContentItem, sources: SourceConfig[]): SourceConfig | undefined {
  const byName = sources.find((source) => source.name === item.sourceName);
  if (byName) return byName;
  const byUrl = sources.find((source) => source.url === item.sourceUrl);
  if (byUrl) return byUrl;
  const normalizedName = normalizeSourceName(item.sourceName);
  return sources.find((source) => normalizeSourceName(source.name) === normalizedName);
}

function normalizeSourceName(value: string): string {
  return value
    .toLowerCase()
    .replace(/（[^）]*）|\([^)]*\)/g, "")
    .replace(/新闻与观点|新闻动态|政策发布|新闻|动态|发布/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function shanghaiDate(value: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

// 未匹配到信源配置的材料仍需一个稳定来源标识，避免把材料 ID 当作信源 ID。
function fallbackSourceId(sourceName: string, sourceUrl: string): string {
  return `unmatched-${stableHash(`${sourceName}|${sourceUrl}`)}`;
}

function missingEnvKeys(source: SourceConfig): string[] {
  if (!source.requiresEnv) return [];
  return source.requiresEnv
    .split(",")
    .map((key) => key.trim())
    .filter((key) => key.length > 0 && !process.env[key]);
}

function buildMaterial(item: ContentItem, source: SourceConfig | undefined): RawMaterial {
  const sourceTier: SourceTier = source ? sourceTierFor(source) : "T2";
  const contentType = classifyContentType(item, source?.contentType || "观点");
  const content: ContentItem = {
    ...item,
    contentType,
    summary: cleanSummaryText(item.summary) || cleanSummaryText(item.title),
    summaryZh: cleanSummaryText(item.summaryZh) || cleanSummaryText(item.titleZh),
    recommendReason: item.recommendReason ? cleanSummaryText(item.recommendReason) : item.recommendReason,
  };
  return {
    id: item.id,
    sourceId: source ? source.id : fallbackSourceId(item.sourceName, item.sourceUrl),
    title: item.title,
    summary: content.summary,
    body: item.body,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl,
    articleUrl: item.articleUrl,
    publishedAt: item.publishedAt,
    contentType,
    region: item.region,
    esgTopic: item.esgTopic,
    sourceTier,
    editorialSource: sourceTier !== "SIGNAL",
    legacyRecommended: Boolean(item.recommended),
    content,
  };
}

function materialsFromSnapshot(
  sources: SourceConfig[],
  warnings: string[],
): RawMaterial[] {
  let rawItems: ContentItem[] = readPublishedContents();
  if (rawItems.length === 0 && existsSync(legacyContentsFile)) {
    // 旧 data/contents.json 仅作为一次性迁移输入，不属于运行时事实源。
    rawItems = readJson<ContentItem[]>(legacyContentsFile, []);
  }

  const unmatched = new Set<string>();
  const materials = rawItems.map((item) => {
    const source = findSource(item, sources);
    if (!source && item.sourceName) unmatched.add(item.sourceName);
    return buildMaterial(item, source);
  });
  for (const name of unmatched) {
    warnings.push(`未匹配到信源配置，已使用临时来源标识：${name}`);
  }
  return materials;
}

function snapshotSourceRuns(
  sources: SourceConfig[],
  materials: RawMaterial[],
  startedAt: Date,
): SourceRunStatus[] {
  const counts = new Map<string, number>();
  for (const material of materials) {
    const id = material.sourceId || "unknown";
    counts.set(id, (counts.get(id) || 0) + 1);
  }
  return sources.map((source) => {
    const count = counts.get(source.id) || 0;
    return {
      id: source.id,
      name: source.name,
      type: source.type,
      state: source.enabled === false ? "skipped" : "ok",
      count,
      rawCount: count,
      error: "",
      warning: source.enabled === false ? "信源已停用" : "",
      channel: "snapshot",
      fallbackUsed: false,
      lastFetchAt: startedAt.toISOString(),
    } satisfies SourceRunStatus;
  });
}

async function liveSourceRuns(
  sources: SourceConfig[],
  warnings: string[],
  startedAt: Date,
): Promise<{ runs: SourceRunStatus[]; collected: RawMaterial[] }> {
  const runs: SourceRunStatus[] = [];
  const collected: RawMaterial[] = [];

  async function collectSourceRaw(source: SourceConfig): Promise<{ items: RawMaterial[]; channel: string; emptyWarning: string; warning?: string }> {
    const type = source.type.toLowerCase();
    if (type === "sec-investreport") {
      return { items: await collectSecInvestreports(source), channel: type, emptyWarning: "" };
    }
    if (type === "api") {
      return { items: await collectCrossrefSource(source), channel: type, emptyWarning: "" };
    }
    if (type === "worldbank") {
      return { items: await collectWorldBankSource(source), channel: type, emptyWarning: "" };
    }
    if (type === "eu-presscorner") {
      {
        const queryWarnings: string[] = [];
        const items = await collectEuPressCornerSource(source, (warning) => queryWarnings.push(warning));
        return { items, channel: type, emptyWarning: queryWarnings.join("；"), warning: queryWarnings.join("；") };
      }
    }
    if (type === "webpage") {
      return {
        items: await collectWebpageSource(source),
        channel: type,
        emptyWarning: "网页适配器未解析到条目，可能需要配置 selectors 或改用 browser-render",
      };
    }
    if (type === "browser-render") {
      return {
        items: await collectBrowserRenderSource(source),
        channel: type,
        emptyWarning: "浏览器渲染后仍未解析到条目，可能需要配置 selectors",
      };
    }
    if (type === "rss") {
      return { items: await collectRssSource(source), channel: type, emptyWarning: "" };
    }
    throw new Error(`实时模式尚未实现 ${source.type} 适配器`);
  }

  async function collectSource(source: SourceConfig) {
    const result = await collectSourceRaw(source);
    const items = result.items.filter((item) => isWithinSourceScope(item, source.scope));
    return { ...result, items, emptyWarning: result.items.length > 0 && !items.length
      ? "本批条目均不在限定 ESG 范围内，未进入评分" : result.emptyWarning };
  }

  async function tryFallbacks(source: SourceConfig): Promise<{
    result: { items: RawMaterial[]; channel: string; name: string } | null;
    attempts: string[];
  }> {
    const attempts: string[] = [];
    for (const fallback of buildFallbackSources(source)) {
      const missing = missingEnvKeys(fallback);
      if (missing.length > 0) {
        attempts.push(`${fallback.name} 缺少环境变量：${missing.join(", ")}`);
        continue;
      }
      try {
        const result = await collectSource(fallback);
        if (result.items.length === 0) {
          attempts.push(`${fallback.name} 未返回条目`);
          continue;
        }
        const items = result.items.map((item) => ({
          ...item,
          sourceId: source.id,
          sourceName: source.name,
          sourceUrl: source.url,
          content: {
            ...item.content,
            sourceName: source.name,
            sourceUrl: source.url,
          },
        }));
        return { result: { items, channel: result.channel, name: fallback.name }, attempts };
      } catch (error) {
        attempts.push(`${fallback.name} 失败：${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { result: null, attempts };
  }

  for (const source of sources) {
    const base = {
      id: source.id,
      name: source.name,
      type: source.type,
      lastFetchAt: startedAt.toISOString(),
    };

    if (source.enabled === false) {
      runs.push({ ...base, state: "skipped", count: 0, rawCount: 0, error: "", warning: "信源已停用", channel: "live", fallbackUsed: false });
      continue;
    }

    const missing = missingEnvKeys(source);
    if (missing.length > 0) {
      const fallbackAttempt = await tryFallbacks(source);
      const fallback = fallbackAttempt.result;
      if (fallback) {
        const warning = `主通道缺少环境变量：${missing.join(", ")}；已使用备用通道：${fallback.name}`;
        collected.push(...fallback.items);
        runs.push({ ...base, state: "ok", count: fallback.items.length, rawCount: fallback.items.length, error: "", warning, channel: `fallback:${fallback.channel}`, fallbackUsed: true });
        warnings.push(`${source.name}：${warning}`);
        continue;
      }
      const fallbackDetail = fallbackAttempt.attempts.length > 0
        ? `；备用通道未成功：${fallbackAttempt.attempts.join("；")}`
        : "";
      const warning = `缺少环境变量：${missing.join(", ")}${fallbackDetail}`;
      runs.push({ ...base, state: "skipped", count: 0, rawCount: 0, error: "", warning, channel: "live", fallbackUsed: false });
      warnings.push(`${source.name} ${warning}`);
      continue;
    }
    try {
      const result = await collectSource(source);
      let fallbackFailureDetail = "";
      if (result.items.length === 0 && source.fallbackOnEmpty) {
        const fallbackAttempt = await tryFallbacks(source);
        const fallback = fallbackAttempt.result;
        if (fallback) {
          const warning = `主通道未返回条目；已使用备用通道：${fallback.name}`;
          collected.push(...fallback.items);
          runs.push({ ...base, state: "ok", count: fallback.items.length, rawCount: fallback.items.length, error: "", warning, channel: `fallback:${fallback.channel}`, fallbackUsed: true });
          warnings.push(`${source.name}：${warning}`);
          continue;
        }
        if (fallbackAttempt.attempts.length > 0) {
          fallbackFailureDetail = `；备用通道未成功：${fallbackAttempt.attempts.join("；")}`;
        }
      }
      collected.push(...result.items);
      const warning = result.items.length === 0
        ? `${result.emptyWarning || (source.fallbackOnEmpty ? "主通道未返回条目" : "")}${fallbackFailureDetail}`
        : result.warning || "";
      runs.push({ ...base, state: "ok", count: result.items.length, rawCount: result.items.length, error: "", warning, channel: result.channel, fallbackUsed: false });
      if (warning) warnings.push(`${source.name}：${warning}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const fallbackAttempt = await tryFallbacks(source);
      const fallback = fallbackAttempt.result;
      if (fallback) {
        const warning = `主通道失败：${message}；已使用备用通道：${fallback.name}`;
        collected.push(...fallback.items);
        runs.push({ ...base, state: "ok", count: fallback.items.length, rawCount: fallback.items.length, error: "", warning, channel: `fallback:${fallback.channel}`, fallbackUsed: true });
        warnings.push(`${source.name}：${warning}`);
        continue;
      }
      const unsupported = message.startsWith("实时模式尚未实现");
      const fallbackDetail = fallbackAttempt.attempts.length > 0
        ? `；备用通道未成功：${fallbackAttempt.attempts.join("；")}`
        : "";
      runs.push({ ...base, state: unsupported ? "skipped" : "failed", count: 0, rawCount: 0, error: unsupported ? "" : message, warning: unsupported ? `${message}，本次沿用快照材料${fallbackDetail}` : fallbackDetail.slice(1), channel: "live", fallbackUsed: false });
      warnings.push(unsupported
        ? `${source.name}：${message}，本次沿用快照材料${fallbackDetail}`
        : `${source.name} 抓取失败：${message}${fallbackDetail}`);
    }
  }

  return { runs, collected };
}

async function acquireMaterials(
  sources: SourceConfig[],
  sourceRuns: SourceRunStatus[],
  warnings: string[],
  startedAt: Date,
): Promise<RawMaterial[]> {
  const snapshot = materialsFromSnapshot(sources, warnings);

  if (mode === "snapshot") {
    sourceRuns.push(...snapshotSourceRuns(sources, snapshot, startedAt));
    return snapshot;
  }

  const collectionSources = requestedSourceIds ? sources.filter((source) => requestedSourceIds.includes(source.id)) : sources;
  if (requestedSourceIds) warnings.push(`局部采集：仅刷新 ${requestedSourceIds.join(", ")}，其他内容沿用发布快照；不代表全信源健康检查。`);
  const { runs, collected } = await liveSourceRuns(collectionSources, warnings, startedAt);
  sourceRuns.push(...runs);

  // 实时结果优先，快照材料补齐尚未实现适配器的信源，避免公开内容在切换时消失。
  const byId = new Map<string, RawMaterial>();
  const heldByArticleUrl = new Map(snapshot.filter(item => item.articleUrl && item.content.publicationHold).map(item => [item.articleUrl!, item]));
  const snapshotContents = snapshot.map((item) => item.content);
  const observedAt = new Date().toISOString();
  for (const material of snapshot) byId.set(material.id, material);
  for (const material of collected) {
    material.content.firstCollectedAt = firstCollectionTime(material.content, snapshotContents, observedAt);
    const existing = byId.get(material.id);
    retainPublicationHold(material, existing || heldByArticleUrl.get(material.articleUrl || ""));
    if (existing) {
      retainOriginalBody(material, existing);
      retainUnchangedEvaluation(material, existing);
      // 同一条材料再次被抓取时，保留快照里已翻译的中文标题与摘要。
      material.content.titleZh = existing.content.titleZh || material.content.titleZh;
      material.content.summaryZh = existing.content.summaryZh || material.content.summaryZh;
      if (material.id === existing.id && material.articleUrl === existing.articleUrl
        && material.title === existing.title && material.publishedAt === existing.publishedAt) {
        material.content.sourceRefs = existing.content.sourceRefs;
        if (existing.content.readingCopyBasis === readingCopyBasis(material.content)) {
          material.content.leadZh = existing.content.leadZh;
          material.content.detailSummaryZh = existing.content.detailSummaryZh;
          material.content.readingCopyBasis = existing.content.readingCopyBasis;
        }
      }
    }
    byId.set(material.id, material);
  }
  return [...byId.values()];
}

async function mapWithConcurrency<T, R>(items: T[], concurrency: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

// 历史内容不再重复调用 LLM，直接沿用上次发布的评分与精选标记。
function decisionFromSnapshot(material: RawMaterial): ScoreDecision {
  const pipeline = material.content.pipeline;
  const score = typeof pipeline?.score === "number" ? pipeline.score : 0;
  const threshold = typeof pipeline?.scoreThreshold === "number" ? pipeline.scoreThreshold : CURATION_FLOOR;
  const selected = Boolean(material.content.recommended) && pipeline?.scoreStatus !== "unavailable"
    && Number.isFinite(score) && score > CURATION_FLOOR && score <= 100 && pipeline?.sourceTier !== "SIGNAL";
  const axes: ScoreAxes = { significance: 0, novelty: 0, credibility: 0, resonance: 0, actionability: 0 };
  const runs: [ScoreRun, ScoreRun] = [
    { score, axes, method: pipeline?.scoreStatus === "unavailable" ? "unavailable" : undefined },
    { score, axes, method: pipeline?.scoreStatus === "unavailable" ? "unavailable" : undefined },
  ];
  return {
    runs,
    displayScore: score,
    threshold,
    understandFloor: UNDERSTAND_FLOOR,
    selected,
    reason: selected ? `沿用历史评分 ${score} 分` : `沿用历史评分 ${score} 分，未达到 ${threshold} 分门槛`,
  };
}

async function main() {
  const startedAt = new Date();
  const sourceConfig = readJson<SourceFile>(sourcesFile, { sources: [] });
  const sources = (sourceConfig.sources || []).filter((source): source is SourceConfig => Boolean(source && source.id));
  if (requestedSourceIds) {
    if (!requestedSourceIds.length || mode === "snapshot") throw new Error("--source-ids 仅适用于 live/llm 模式，且不能为空");
    for (const id of requestedSourceIds) if (!sources.some((source) => source.id === id && source.enabled !== false)) throw new Error(`未找到已启用信源：${id}`);
  }
  const warnings: string[] = [];
  const sourceRuns: SourceRunStatus[] = [];

  const acquiredMaterials = await acquireMaterials(sources, sourceRuns, warnings, startedAt);
  const rawMaterials = acquiredMaterials.filter((material) => {
    const excluded = isExcludedArticleUrl(material.articleUrl || "", material.title);
    const future = !isPlausiblePublishedDate(material.publishedAt, startedAt.getTime());
    const afterToday = material.publishedAt.slice(0, 10) > shanghaiDate(startedAt);
    return !excluded && !future && !afterToday;
  });
  const droppedMaterials = acquiredMaterials.length - rawMaterials.length;
  if (droppedMaterials > 0) {
    warnings.push(`已过滤 ${droppedMaterials} 条活动页、无效日期或未来日期的材料。`);
  }

  const processed: ProcessedMaterial[] = [];
  let blocked = 0;
  let unknown = 0;

  const prefiltered: Array<{ material: RawMaterial; prefilter: PrefilterResult; sourceTier: SourceTier }> = [];
  for (const material of rawMaterials) {
    const configuredSource = findSource(material.content, sources);
    if (configuredSource?.scope && !isWithinSourceScope(material, configuredSource.scope)) {
      blocked += 1;
      continue;
    }
    const prefilter: PrefilterResult = prefilterMaterial(material);
    if (prefilter.label === "BLOCK") {
      blocked += 1;
      continue;
    }
    if (prefilter.label === "UNKNOWN") unknown += 1;
    prefiltered.push({ material, prefilter, sourceTier: material.sourceTier || "T2" });
  }

  const previousStatus = readPipelineStatus();
  const previousFinishedMs = previousStatus?.finishedAt ? Date.parse(previousStatus.finishedAt) : NaN;
  const incrementalEnabled = (mode === "llm" || mode === "live") && Number.isFinite(previousFinishedMs);
  const incrementalCutoffMs = incrementalEnabled
    ? previousFinishedMs - INCREMENTAL_LOOKBACK_HOURS * 3_600_000
    : 0;
  let incrementalScoredCount = 0;
  let incrementalReusedCount = 0;

  const scored = await mapWithConcurrency(prefiltered, mode === "llm" ? 6 : 1, async (entry) => {
    const publishedMs = Date.parse(entry.material.publishedAt);
    // 新进入系统的材料即使发布日期较早，也必须评分；不能因为增量窗口而拿到 0 分。
    const isNewToSystem = !entry.material.content.pipeline || entry.material.content.pipeline.scoreStatus === "unavailable";
    // 非 LLM 模式只复用历史评分；新材料待评，不能通过管理入口绕过正式评分。
    if (mode !== "llm") {
      if (!isNewToSystem) {
        incrementalReusedCount += 1;
        return { ...entry, runs: null as [ScoreRun, ScoreRun] | null };
      }
      const axes: ScoreAxes = { significance: 0, novelty: 0, credibility: 0, resonance: 0, actionability: 0 };
      const runs: [ScoreRun, ScoreRun] = [{ score: 0, axes, method: "unavailable" }, { score: 0, axes, method: "unavailable" }];
      return { ...entry, runs };
    }
    const sourceRequested = !requestedSourceIds || requestedSourceIds.includes(entry.material.sourceId || "")
      || sources.some((source) => requestedSourceIds.includes(source.id) && (source.name === entry.material.sourceName || source.url === entry.material.sourceUrl));
    if (requestedSourceIds && !sourceRequested) {
      incrementalReusedCount += 1;
      return { ...entry, runs: null as [ScoreRun, ScoreRun] | null };
    }
    const isIncrementalNew = isNewToSystem || !incrementalEnabled || !Number.isFinite(publishedMs) || publishedMs >= incrementalCutoffMs;
    if (!isIncrementalNew) {
      incrementalReusedCount += 1;
      return { ...entry, runs: null as [ScoreRun, ScoreRun] | null };
    }
    incrementalScoredCount += 1;
    return {
      ...entry,
      runs: await scoreMaterialWithLlm(entry.material),
    };
  });

  for (const entry of scored) {
    const decision = entry.runs
      ? decideSelection(entry.runs, entry.sourceTier)
      : decisionFromSnapshot(entry.material);
    const understanding = understandMaterial(entry.material, entry.sourceTier);
    understanding.editorialJudgment = "";
    const fact = structureMaterial(entry.material);
    processed.push({
      material: entry.material,
      sourceTier: entry.sourceTier,
      prefilter: entry.prefilter,
      decision,
      understanding,
      fact,
      legacySelected: Boolean(entry.material.legacyRecommended),
    });
  }

  const clusterInputs: ClusterInput[] = processed.map((entry) => ({
    material: entry.material,
    sourceId: entry.material.sourceId || fallbackSourceId(entry.material.sourceName, entry.material.sourceUrl),
    sourceTier: entry.sourceTier,
    editorialSource: Boolean(entry.material.editorialSource),
    fact: entry.fact,
  }));
  const clusters: StoryCluster[] = clusterMaterials(clusterInputs);
  const clusterByMember = new Map<string, StoryCluster>();
  const clusterEvidence = new Map<string, HeatEvidence[]>();
  for (const cluster of clusters) {
    for (const memberId of cluster.memberIds) clusterByMember.set(memberId, cluster);
    const evidence = processed
      .filter((entry) => cluster.memberIds.includes(entry.material.id))
      .map((entry) => ({
        sourceId: entry.material.sourceId || fallbackSourceId(entry.material.sourceName, entry.material.sourceUrl),
        sourceTier: entry.sourceTier,
        publishedAt: entry.material.publishedAt,
        editorialSource: Boolean(entry.material.editorialSource),
      }));
    clusterEvidence.set(cluster.id, evidence);
    const heat = calculateHeat(evidence, startedAt);
    cluster.heat = heat.score;
    cluster.heat6hAgo = heat.heat6hAgo;
    cluster.trend = heat.trend;
    cluster.trendPct = heat.trendPct;
    cluster.badges = heat.badges;
    cluster.signalCount = heat.signalParticipants;
    const sourceNameBySourceId = new Map<string, string>();
    for (const entry of processed) {
      if (cluster.memberIds.includes(entry.material.id)) {
        sourceNameBySourceId.set(
          entry.material.sourceId || fallbackSourceId(entry.material.sourceName, entry.material.sourceUrl),
          entry.material.sourceName,
        );
      }
    }
    cluster.sourceNames = [...new Set(cluster.participants.map((id) => sourceNameBySourceId.get(id) || id))];
  }

  const selectedEntries = processed.filter((entry) => entry.decision.selected);
  const generatedReasons = mode === "llm"
    ? await generateRecommendReasonsWithLlm(selectedEntries.map((entry) => ({
      id: entry.material.id,
      title: entry.understanding.titleZh,
      summary: `${entry.understanding.summaryZh} ${entry.fact.action} ${entry.fact.object}`,
      score: entry.decision.displayScore,
      contentType: entry.material.contentType,
      region: entry.material.region,
      sourceName: entry.material.sourceName,
      fact: entry.fact,
    })))
    : new Map<string, string>();
  for (const entry of processed) {
    if (!entry.decision.selected) {
      entry.understanding.editorialJudgment = "";
      continue;
    }
    entry.understanding.editorialJudgment = generatedReasons.get(entry.material.id)
      || (mode === "llm"
        ? recommendReasonFor(entry.material, entry.decision)
        : entry.material.content.recommendReason || recommendReasonFor(entry.material, entry.decision));
  }

  const contentPromptVersion = promptVersion(["content-understanding", "structure", "selection-score", "recommend-reason"]);
  const contents = processed
    .map((entry) => {
      const cluster = clusterByMember.get(entry.material.id);
      if (!cluster) return null;
      return toPublishedItem(entry, cluster, { preserveLegacySelection, promptVersion: contentPromptVersion });
    })
    .filter((item): item is ContentItem => Boolean(item))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const hotspots = selectHotspots(clusters, contents, startedAt);

  if (mode === "llm") {
    warnings.push("llm 模式：两次独立评分均成功才可入选；缺配置或调用失败保留待评分，不回退启发式高分。待评内容不公开，后续运行重试。");
    const unavailableCount = contents.filter((item) => item.pipeline?.scoreStatus === "unavailable").length;
    if (unavailableCount) warnings.push(`评分不可用：${unavailableCount} 条保留为待评分，已阻止公开展示及精选。`);
  }
  if (mode === "live") {
    warnings.push("实时模式仅对已实现的 RSS 适配器联网，其余信源沿用快照材料。");
  }
  if (incrementalEnabled) {
    warnings.push(`增量评分：新/变更内容 ${incrementalScoredCount} 条，沿用历史评分 ${incrementalReusedCount} 条（回看 ${INCREMENTAL_LOOKBACK_HOURS} 小时）。`);
  }

  const finishedAt = new Date();
  const status: PipelineStatus = {
    pipelineVersion: PIPELINE_VERSION,
    command: requestedSourceIds ? `npm run pipeline -- --mode=${mode} --source-ids=${requestedSourceIds.join(",")}` : "npm run pipeline",
    mode,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    rawCount: rawMaterials.length,
    passedPrefilter: processed.length,
    blockedPrefilter: blocked,
    unknownPrefilter: unknown,
    scoredCount: processed.length,
    selectedCount: contents.filter((item) => item.recommended).length,
    storyCount: clusters.length,
    hotStoryCount: hotspots.length,
    sourceCount: sources.length,
    incrementalCutoff: incrementalEnabled ? new Date(incrementalCutoffMs).toISOString() : undefined,
    incrementalScoredCount,
    incrementalReusedCount,
    warnings,
    sourceRuns,
    promptVersions: promptVersions(PROMPT_NAMES),
  };

  const bundle: PublicationBundle = {
    version: PIPELINE_VERSION,
    generatedAt: finishedAt.toISOString(),
    contents,
    stories: clusters,
    hotspots,
    status,
  };

  const heatHistoryStories: Record<string, HeatPoint[]> = {};
  for (const cluster of clusters) {
    if (cluster.participants.length < 2) continue;
    const evidence = clusterEvidence.get(cluster.id) || [];
    const points: HeatPoint[] = [];
    for (let offsetHours = 48; offsetHours >= 0; offsetHours -= 1) {
      const at = new Date(startedAt.getTime() - offsetHours * 3_600_000);
      const heatAt = calculateHeat(evidence, at);
      points.push({ hour: at.toISOString(), heat: heatAt.score, participants: heatAt.participants });
    }
    heatHistoryStories[cluster.id] = points;
  }

  writePublicationBundle(bundle);
  writeDaily(buildDailyReport(contents, hotspots, finishedAt));
  writeHeatHistory({ generatedAt: finishedAt.toISOString(), stories: heatHistoryStories });
  await closeBrowserRender();

  process.stdout.write(
    `ESG Compass v2 pipeline (${mode})\n`
    + `raw=${status.rawCount} published=${contents.length} selected=${status.selectedCount} `
    + `stories=${status.storyCount} hotspots=${status.hotStoryCount} `
    + `incremental=${incrementalScoredCount} reused=${incrementalReusedCount}\n`,
  );
  if (warnings.length) process.stdout.write(`warnings=${warnings.join(" | ")}\n`);
}

main()
  // 某些 HTTP 客户端会保留 keep-alive 句柄；数据已落盘后显式退出，避免自动化任务悬挂。
  .then(() => process.exit(0))
  .catch(async (error) => {
    process.stderr.write(`[pipeline] failed: ${error instanceof Error ? error.stack || error.message : String(error)}\n`);
    await closeBrowserRender();
    process.exit(1);
  });
