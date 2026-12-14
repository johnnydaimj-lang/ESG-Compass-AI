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

// New text or a new score cannot silently clear an explicit source review hold.
export function retainPublicationHold(fresh: RawMaterial, previous?: RawMaterial): void {
  if (previous?.content.publicationHold && fresh.id === previous.id && fresh.articleUrl
    && fresh.articleUrl === previous.articleUrl && fresh.title === previous.title
    && fresh.publishedAt === previous.publishedAt) {
    fresh.content.publicationHold = { ...previous.content.publicationHold };
  }
}

// A live feed has no pipeline metadata. Do not treat an unchanged, previously
// scored article as new merely because its publisher returned it again.
export function retainUnchangedEvaluation(fresh: RawMaterial, previous?: RawMaterial): void {
  const text = (value?: string) => (value || "").replace(/\s+/g, " ").trim();
  if (!previous || fresh.id !== previous.id || !fresh.articleUrl || fresh.articleUrl !== previous.articleUrl
    || fresh.title !== previous.title || fresh.publishedAt !== previous.publishedAt
    || fresh.sourceName !== previous.sourceName || fresh.sourceUrl !== previous.sourceUrl
    || fresh.sourceTier !== previous.sourceTier || fresh.contentType !== previous.contentType
    || text(fresh.summary) !== text(previous.summary) || text(fresh.body) !== text(previous.body)
    || previous.content.pipeline?.scoreStatus !== "scored") return;
  fresh.content.pipeline = { ...previous.content.pipeline };
  fresh.content.recommended = previous.content.recommended;
  fresh.content.recommendReason = previous.content.recommendReason;
  fresh.content.esgTopic = previous.content.esgTopic;
  fresh.esgTopic = previous.esgTopic;
  fresh.legacyRecommended = previous.legacyRecommended;
}
