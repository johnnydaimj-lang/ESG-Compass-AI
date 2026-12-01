import type { ContentItem } from "../contracts/content";
import { isFeedEligible } from "../feed-policy";

// Operational scope only: it never changes scoring or publication eligibility.
export function parseItemScope(args: readonly string[]): Set<string> | undefined {
  if (!args.length) return;
  if (args.length !== 1 || !args[0].startsWith("--ids=")) throw new Error("Supported: --ids=<id,id,...>");
  const ids = args[0].slice(6).split(",");
  if (ids.some((id) => !id || id.trim() !== id) || new Set(ids).size !== ids.length) throw new Error("Item IDs must be nonempty, unique and exact");
  return new Set(ids);
}

export function validateItemScope(ids: ReadonlySet<string> | undefined, items: readonly { id: string }[]): void {
  if (!ids) return;
  const known = new Set(items.map((item) => item.id));
  for (const id of ids) if (!known.has(id)) throw new Error(`Unknown item ID: ${id}`);
}

export function parseReadingCopyScope(args: readonly string[], items: readonly ContentItem[]) {
  const readingCopyMode = args.includes("--reading-copy");
  const requestedIds = parseItemScope(args.filter((arg) => arg !== "--reading-copy"));
  validateItemScope(requestedIds, items);
  if (readingCopyMode && (!requestedIds || requestedIds.size > 4)) throw new Error("Reading copy requires --ids=<up to four exact IDs>; no request sent");
  if (readingCopyMode && items.some((item) => requestedIds!.has(item.id) && !isFeedEligible(item))) throw new Error("Reading copy accepts only already-public eligible items; repair eligibility separately");
  return { readingCopyMode, requestedIds };
}
