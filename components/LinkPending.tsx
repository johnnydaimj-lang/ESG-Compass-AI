"use client";

import { useLinkStatus } from "next/link";

export default function LinkPending() {
  const { pending } = useLinkStatus();
  return <span role="status" className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden rounded" aria-live="polite">
    {pending && <><span aria-hidden="true" className="block h-full bg-brand motion-safe:animate-pulse" /><span className="sr-only">正在打开页面…</span></>}
  </span>;
}
