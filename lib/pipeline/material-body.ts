import type { RawMaterial } from "../contracts/pipeline";
// Reuse a previously captured source body only for the same occurrence and
// exact source URL/title. Fresh nonempty original text always wins.
export function retainOriginalBody(fresh: RawMaterial, previous?: RawMaterial): void {
  if (fresh.body?.trim() || !previous?.body?.trim()) return;
  if (fresh.id !== previous.id || !fresh.articleUrl || fresh.articleUrl !== previous.articleUrl
    || fresh.title !== previous.title || fresh.publishedAt !== previous.publishedAt) return;
  fresh.body = previous.body;
  fresh.content.body = previous.body;
}
