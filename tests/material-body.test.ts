import test from "node:test";
import assert from "node:assert/strict";
import type { RawMaterial } from "../lib/contracts/pipeline";
import { retainOriginalBody } from "../lib/pipeline/material-body";
test("same-article RSS refresh retains captured original text without crossing occurrence identity", () => {
  const raw = { id: "a", title: "Original", articleUrl: "https://example.org/a", publishedAt: "2026-12-06", body: "Captured source text", content: {} } as RawMaterial;
  const fresh = { ...raw, body: "", content: {} } as RawMaterial;
  retainOriginalBody(fresh, raw); assert.equal(fresh.body, raw.body);
  for (const change of [{ id: "b" }, { articleUrl: "https://example.org/b" }, { title: "Different" }, { publishedAt: "2026-12-07" }]) {
    const next = { ...raw, ...change, body: "", content: {} } as RawMaterial;
    retainOriginalBody(next, raw); assert.equal(next.body, "");
  }
  const newer = { ...raw, body: "New captured text", content: {} } as RawMaterial;
  retainOriginalBody(newer, raw); assert.equal(newer.body, "New captured text");
});
