import test from "node:test";
import assert from "node:assert/strict";
import { fetchEuQuery } from "../lib/pipeline/eu-request";
import { validatedAttentionScore } from "../lib/pipeline/score-validation";
import { decideSelection } from "../lib/pipeline/score";
import { scoreMaterialWithLlm } from "../lib/pipeline/llm";
import type { RawMaterial } from "../lib/contracts/pipeline";
const axes = { significance: 0, novelty: 0, credibility: 0, resonance: 0, actionability: 0 };

test("missing config or one failed LLM score remains unavailable instead of heuristic selection", async () => {
  const previousKey = process.env.LLM_API_KEY;
  const originalFetch = globalThis.fetch;
  const material = { title: "企业公布减排投资与量化计划", summary: "已批准投资并公布明确实施进展。" } as RawMaterial;
  try {
    process.env.LLM_API_KEY = "";
    globalThis.fetch = (async () => { throw new Error("should not request without config"); }) as typeof fetch;
    const missing = await scoreMaterialWithLlm(material);
    assert.ok(missing.every((run) => run.method === "unavailable" && run.score === 0));
    process.env.LLM_API_KEY = "test-only-placeholder";
    let calls = 0;
    globalThis.fetch = (async () => ++calls === 1
      ? Response.json({ choices: [{ message: { content: '{"attentionScore":99}' } }] })
      : new Response("", { status: 500 })) as typeof fetch;
    const failed = await scoreMaterialWithLlm(material);
    assert.equal(calls, 2);
    assert.ok(failed.every((run) => run.method === "unavailable" && run.score === 0));
    assert.equal(decideSelection(failed, "T1").selected, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = previousKey;
  }
});

test("EU transient 500 is retried without changing query", async () => {
  let calls = 0;
  const fetcher = (async () => ++calls === 1 ? new Response("", { status: 500 })
    : Response.json({ docuLanguageListResources: [{ refCode: "IP/26/1" }] })) as typeof fetch;
  assert.equal((await fetchEuQuery(new URL("https://example.com/?text=climate"), 1000, fetcher)).length, 1);
  assert.equal(calls, 2);
});
test("EU authentication or malformed payload does not become empty success", async () => {
  let calls = 0;
  await assert.rejects(fetchEuQuery(new URL("https://example.com/"), 1000, (async () => { calls++; return new Response("", { status: 401 }); }) as typeof fetch));
  assert.equal(calls, 1);
  await assert.rejects(fetchEuQuery(new URL("https://example.com/"), 1000, (async () => Response.json({ unexpected: [] })) as typeof fetch));
});
test("scores reject coercion, overflow, invalid values and lowered selection thresholds", () => {
  for (const value of [null, "90", [90], 101, -1, 75.5, NaN, Infinity]) assert.equal(validatedAttentionScore(value), null);
  assert.equal(validatedAttentionScore(76), 76);
  const run = { score: 74, axes };
  assert.equal(decideSelection([run, run], "T1", { threshold: 20, understandFloor: 0 }).selected, false);
  assert.equal(decideSelection([{ score: 99, axes, method: "unavailable" }, { score: 99, axes }], "T1").selected, false);
  assert.equal(decideSelection([{ score: 101, axes }, { score: 101, axes }], "T1").selected, false);
  assert.equal(decideSelection([{ score: 90.5, axes }, { score: 90.5, axes }], "T1").selected, false);
});
