import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveKnowledgeEvidence } from "../lib/knowledge-policy";
import { knowledgeTimeline, selectKnowledgePolicies } from "../lib/knowledge-browser";
import KnowledgePolicyCard from "../components/KnowledgePolicyCard";

const raw = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
const resolve = (data = raw, asOf = "2026-12-03") => resolveKnowledgeEvidence(data, "esg-disclosure", asOf).policies;

test("MOF issued voluntary standards stay distinct from mandatory exchange rules and proposals", () => {
  const refs = resolve(), mof = refs.filter((p) => p.id.startsWith("cn-mof-"));
  assert.equal(mof.length, 6);
  assert.equal(mof.filter((p) => p.status === "guidance").length, 4);
  assert.ok(mof.every((p) => p.fresh && p.region === "中国大陆" && p.countryIds.join() === "cn" && !p.effectiveOn && !p.applicationStartsOn));
  assert.ok(!selectKnowledgePolicies(refs, "中国", "cn").filter((p) => p.status === "current").some((p) => p.id.startsWith("cn-mof-")));
  const draft = mof.find((p) => p.id === "cn-mof-biodiversity-consultation-2026")!;
  assert.equal(draft.status, "proposed");
  assert.equal(draft.publishedOn, "2026-12-01");
  assert.ok(!knowledgeTimeline(mof).some((entry) => entry.date === "2026-12-18"));
  assert.equal(resolveKnowledgeEvidence(raw, "biodiversity", "2026-12-03").policies.find((p) => p.id === draft.id)?.status, "proposed");
});

test("reviewed official interpretations attach to the exact parent without adding timeline events", () => {
  const basic = resolve().find((p) => p.id === "cn-mof-basic-standard-2024")!;
  assert.equal(basic.officialReadings?.length, 1);
  assert.equal(knowledgeTimeline([basic]).length, 1);
  const html = renderToStaticMarkup(createElement(KnowledgePolicyCard, { item: basic }));
  assert.ok(html.includes("配套官方解读") && html.includes(basic.officialReadings![0].sourceUrl));
  assert.ok(html.indexOf("<details") < html.indexOf("配套官方解读") && html.indexOf("配套官方解读") < html.indexOf("</details>"));
  assert.ok(!renderToStaticMarkup(createElement(KnowledgePolicyCard, { item: { ...basic, fresh: false } })).includes("配套官方解读"));
  const r = basic.officialReadings![0];
  const invalid = [{ ...r, issuerHost: "example.com" }, { ...r, sourceUrl: "https://example.com/a" }, { ...r, sourceUrl: "http://kjs.mof.gov.cn/a" }, { ...r, sourceUrl: basic.sourceUrl }, { ...r, sourceUrl: "https://kjs.mof.gov.cn/" }, { ...r, evidenceLocator: "" }, { ...r, reviewedOn: "2026-12-04" }, { ...r, reviewedOn: "2026-02-30" }, { ...r, reviewedOn: "2026-09-01" }];
  const result = resolve({ version: 1, policies: [{ ...basic, officialReadings: [...invalid, r, r] }], trends: [] });
  assert.deepEqual(result[0].officialReadings, [r]);
  assert.deepEqual(resolve({ version: 1, policies: [basic], trends: [] }, "2027-03-01")[0].officialReadings, []);
});
