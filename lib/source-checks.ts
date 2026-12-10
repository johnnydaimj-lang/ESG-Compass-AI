import { createHash } from 'node:crypto';
export interface FocusedSourceCheck {
  sourceId: string; fingerprint: string; checkedAt: string;
  state: 'ok' | 'failed'; count: number; rawCount: number; error: string;
}
export function sourceFingerprint(source: object): string {
  return createHash('sha256').update(JSON.stringify(source)).digest('hex');
}
export function latestFocusedCheck<T extends { id: string }>(checks: unknown, source: T, pipelineAt?: string, now = Date.now()): FocusedSourceCheck | undefined {
  if (!Array.isArray(checks)) return;
  const fingerprint = sourceFingerprint(source);
  return checks.filter((check): check is FocusedSourceCheck => !!check && check.sourceId === source.id && check.fingerprint === fingerprint
    && ['ok','failed'].includes(check.state) && Number.isInteger(check.count) && check.count >= 0
    && Number.isInteger(check.rawCount) && check.rawCount >= check.count && typeof check.error === 'string'
    && Number.isFinite(Date.parse(check.checkedAt)) && Date.parse(check.checkedAt) <= now
    && now - Date.parse(check.checkedAt) <= 7 * 86400000
    && (!pipelineAt || Date.parse(check.checkedAt) > Date.parse(pipelineAt)))
    .sort((a,b)=>Date.parse(b.checkedAt)-Date.parse(a.checkedAt))[0];
}
