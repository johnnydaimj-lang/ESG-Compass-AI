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
