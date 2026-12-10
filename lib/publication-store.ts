import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ContentItem } from "@/lib/contracts/content";
import { adoptPrimaryContents, type PrimaryAdoption } from "./primary-adoption";
import { isEditorialReferenceUrl } from "./reference-links";
import { selectHotspots } from "./hotspots";
import { sanitizeDailyReport } from "./pipeline/daily";
import type {
  DailyReport,
  HeatHistory,
  PipelineStatus,
  PublicationBundle,
  StoryCluster,
} from "@/lib/contracts/pipeline";

const PUBLICATION_DIR = resolve(process.cwd(), "data", "publication");
const CONTENTS_FILE = resolve(PUBLICATION_DIR, "contents.json");
const STORIES_FILE = resolve(PUBLICATION_DIR, "stories.json");
const HOTSPOTS_FILE = resolve(PUBLICATION_DIR, "hotspots.json");
const STATUS_FILE = resolve(PUBLICATION_DIR, "status.json");
const DAILY_FILE = resolve(PUBLICATION_DIR, "daily.json");
const HEAT_HISTORY_FILE = resolve(PUBLICATION_DIR, "heat-history.json");

interface JsonCacheEntry {
  mtimeMs: number;
  size: number;
  value: unknown;
}

const jsonCache = new Map<string, JsonCacheEntry>();

function readJson<T>(path: string, fallback: T): T {
  try {
    const stat = statSync(path);
    const cached = jsonCache.get(path);
    if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
      return cached.value as T;
    }
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    jsonCache.set(path, { mtimeMs: stat.mtimeMs, size: stat.size, value: parsed });
    return parsed as T;
  } catch {
    jsonCache.delete(path);
    return fallback;
  }
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(PUBLICATION_DIR, { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n", "utf8");
  try {
    const stat = statSync(path);
    jsonCache.set(path, { mtimeMs: stat.mtimeMs, size: stat.size, value });
  } catch {
    jsonCache.delete(path);
  }
}

let adoptionInput: ContentItem[] | undefined;
let adoptionRules: PrimaryAdoption[] | undefined;
let adoptionDate = "";
let adoptedContents: ContentItem[] = [];
// Mutation workflows must not persist the derived primary-document view over
// its archived discovery records.
export function readStoredContents(): ContentItem[] {
  return readJson<ContentItem[]>(CONTENTS_FILE, []);
}
export function readPublishedContents(): ContentItem[] {
  const items = readStoredContents();
  const rules = readJson<PrimaryAdoption[]>(resolve(process.cwd(), "data", "primary-adoptions.json"), []);
  const asOf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
  if (items !== adoptionInput || rules !== adoptionRules || asOf !== adoptionDate) {
    adoptedContents = adoptPrimaryContents(items, rules, asOf).map(item => {
      const refs = item.sourceRefs?.filter(ref => isEditorialReferenceUrl(ref.sourceUrl));
      return refs && refs.length !== item.sourceRefs?.length ? { ...item, sourceRefs: refs } : item;
    });
    adoptionInput = items;
    adoptionRules = rules;
    adoptionDate = asOf;
  }
  return adoptedContents;
}

export function readEventProgress(): unknown {
  return readJson<unknown>(resolve(PUBLICATION_DIR, "event-progress.json"), null);
}

export function readStories(): StoryCluster[] {
  return readJson<StoryCluster[]>(STORIES_FILE, []);
}

export function readHotspots(): StoryCluster[] {
  return selectHotspots(readStories(), readPublishedContents());
}

let dailyCache: { report: DailyReport; contents: ContentItem[]; stories: StoryCluster[]; result: DailyReport } | undefined;
export function readDaily(): DailyReport | null {
  const report = readJson<DailyReport | null>(DAILY_FILE, null);
  if (!report) { dailyCache = undefined; return null; }
  const contents = readPublishedContents(), stories = readStories();
  if (!dailyCache || dailyCache.report !== report || dailyCache.contents !== contents || dailyCache.stories !== stories)
    dailyCache = { report, contents, stories, result: sanitizeDailyReport(report, contents, stories) };
  return structuredClone(dailyCache.result);
}

export function readHeatHistory(): HeatHistory | null {
  return readJson<HeatHistory | null>(HEAT_HISTORY_FILE, null);
}

export function readPipelineStatus(): PipelineStatus | null {
  return readJson<PipelineStatus | null>(STATUS_FILE, null);
}

export function readPublicationBundle(): PublicationBundle | null {
  const status = readPipelineStatus();
  if (!status) return null;
  return {
    version: status.pipelineVersion,
    generatedAt: status.finishedAt,
    contents: readPublishedContents(),
    stories: readStories(),
    hotspots: readHotspots(),
    status,
  };
}

export function writePublishedContents(contents: ContentItem[]): void {
  writeJson(CONTENTS_FILE, contents);
  adoptionInput = undefined;
}

export function writeStories(stories: StoryCluster[]): void {
  writeJson(STORIES_FILE, stories);
}

export function writeDaily(report: DailyReport): void {
  writeJson(DAILY_FILE, report);
}

export function writeHeatHistory(history: HeatHistory): void {
  writeJson(HEAT_HISTORY_FILE, history);
}

export function writePublicationBundle(bundle: PublicationBundle): void {
  writePublishedContents(bundle.contents);
  writeJson(STORIES_FILE, bundle.stories);
  writeJson(HOTSPOTS_FILE, bundle.hotspots);
  writeJson(STATUS_FILE, bundle.status);
  writeJson(resolve(PUBLICATION_DIR, "version.json"), {
    pipelineVersion: bundle.version,
    generatedAt: bundle.generatedAt,
  });
}

export function hasPublicationSnapshot(): boolean {
  return existsSync(CONTENTS_FILE);
}
