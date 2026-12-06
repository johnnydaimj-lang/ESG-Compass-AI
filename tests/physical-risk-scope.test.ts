import test from "node:test";
import assert from "node:assert/strict";
import { isWithinSourceScope } from "../lib/pipeline/source-scope";
const scope = { profile: "esg-substantive-v1" as const, allowedHosts: ["theguardian.com"] };
const base = { title: "El Niño this winter", summary: "Experts warn flooding threatens coastal homes.", body: "",
  articleUrl: "https://www.theguardian.com/environment/example", publishedAt: "2026-12-05T16:00:30Z" };
test("physical climate risk requires named mechanism, hazard, exposure and evidence", () => {
  assert.equal(isWithinSourceScope(base, scope), true);
  for (const summary of ["Experts warn of rain tomorrow.", "Flooding forecasts this winter.", "Experts warn of coastal flooding."]) {
    assert.equal(isWithinSourceScope({ ...base, summary }, scope), false);
  }
  assert.equal(isWithinSourceScope({ ...base, articleUrl: "https://unverified.example/news" }, scope), false);
});
