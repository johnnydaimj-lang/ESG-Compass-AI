import { readEventProgress, readPublishedContents } from "@/lib/publication-store";
import { resolveProgress } from "@/lib/event-progress";
import { createPolicyRelationLookup } from "@/lib/policy-context";
import type { ContentItem } from "@/lib/contracts/content";

// Only the current immutable file snapshots and UTC review day are retained.
// Fresh copies prevent a caller from altering later readers' cached results.
export function createProgressReader(loadSnapshot: () => unknown, loadContents: () => ContentItem[], day = () => new Date().toISOString().slice(0, 10)) {
  let cached: { snapshot: unknown; contents: ContentItem[]; asOf: string; matters: ReturnType<typeof resolveProgress>; relations: ReturnType<typeof createPolicyRelationLookup> } | undefined;
  function model() {
    const snapshot = loadSnapshot(), contents = loadContents(), asOf = day();
    if (!cached || cached.snapshot !== snapshot || cached.contents !== contents || cached.asOf !== asOf)
      cached = { snapshot, contents, asOf, matters: resolveProgress(snapshot, contents, asOf), relations: createPolicyRelationLookup(snapshot, contents, asOf) };
    return cached;
  }
  return {
    getProgressMatters: () => structuredClone(model().matters),
    getProgressForEvent: (id: string) => {
      const matches = model().matters.filter(matter => matter.entries.some(entry => entry.contentId === id) || matter.policy?.insights.some(insight => insight.contentId === id));
      return matches.length === 1 ? structuredClone(matches[0]) : undefined;
    },
    getPolicyRelationsForEvent: (id: string) => structuredClone(model().relations(id)),
    getProgressForZone: (id: string) => structuredClone(model().matters.filter(matter => matter.zoneIds.includes(id))),
  };
}

const reader = createProgressReader(readEventProgress, readPublishedContents);
export const { getProgressMatters, getProgressForEvent, getPolicyRelationsForEvent, getProgressForZone } = reader;
