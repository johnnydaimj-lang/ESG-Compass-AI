export default function Loading() {
  return <div role="status" aria-live="polite" className="space-y-5 py-6">
    <p className="text-sm text-ink-soft">正在打开页面…</p>
    <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
      <div className="h-8 w-48 rounded bg-line/50" />
      <div className="h-32 rounded-lg border border-line bg-surface" />
      <div className="h-32 rounded-lg border border-line bg-surface" />
    </div>
  </div>;
}
