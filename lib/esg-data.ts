import type { ContentItem } from "@/lib/contracts/content";
import { readPublishedContents } from "@/lib/publication-store";
import { dedupeContents } from "@/lib/publication-query";

export {
  CONTENT_TYPES,
  SASB_TOPICS,
  getContentLink,
  getHomeSummary,
  getHomeTitle,
  summarizeForHome,
} from "@/lib/contracts/content";
export type {
  AcademicImpact,
  ContentItem,
  ContentType,
  ExpertImpact,
  ImpactAnalysis,
  IndustryImpact,
  ImportanceLevel,
  PolicyImpact,
  RatingImpact,
  SasbTopic,
  SourceRef,
  StructuredFact,
} from "@/lib/contracts/content";

export function loadContents(): ContentItem[] {
  try {
    return readPublishedContents();
  } catch {
    console.warn("[esg-data] 读取 publication/contents.json 失败");
    return [];
  }
}

// publication-store replaces the snapshot array when its file changes. Index
// by that identity so repeated server readers share the work without a TTL.
let indexedSnapshot: ContentItem[] | undefined;
let indexedContents: ContentItem[] = [];
let contentsById = new Map<string, ContentItem>();

function refreshContentIndex(): void {
  const snapshot = loadContents();
  if (snapshot !== indexedSnapshot) {
    indexedContents = dedupeContents(snapshot);
    contentsById = new Map(indexedContents.map((item) => [item.id, item]));
    indexedSnapshot = snapshot;
  }
}

export function getAllContents(): ContentItem[] {
  refreshContentIndex();
  // Retain the old API's fresh array so callers cannot mutate the shared index.
  return indexedContents.slice();
}

export function getContentById(id: string): ContentItem | undefined {
  refreshContentIndex();
  return contentsById.get(id);
}
