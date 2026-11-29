import assert from "node:assert/strict";
import test from "node:test";
import { isWithinSourceScope, type SourceScope } from "../lib/pipeline/source-scope";
import { buildFallbackSources } from "../lib/pipeline/source-fallback";
import { sourceTierFor, type SourceConfig } from "../lib/pipeline/collect";

const now = Date.parse("2026-11-20T12:00:00Z");

test("governance, safety and weather hedging require substantive ESG evidence, not ordinary markets or AI releases", () => {
  for (const material of [item("Board reinstates executive", "Independent directors investigate and establish a compliance committee to oversee risk."),
    item("首批气温指数互换落地", "交易机制用于气候风险管理。"),
    item("生产安全事故隐患排查治理条例草案通过", "企业隐患排查与责任治理。")]) assert.equal(isWithinSourceScope(material, scope, now), true);
  for (const material of [item("New AI GPU launches", "Company announces a faster processor with higher financial returns."),
    item("资本市场投融资改革部署", "研究提升金融市场流动性与交易效率。")]) assert.equal(isWithinSourceScope(material, scope, now), false);
});
const scope: SourceScope = { profile: "esg-substantive-v1", allowedHosts: ["example.com"], excludeTitlePatterns: ["\\blive\\b"], excludeUrlPatterns: ["/live/"] };
function item(title: string, summary = "") {
  return { title, summary, articleUrl: "https://example.com/news/article", publishedAt: "2026-11-19T00:00:00Z" };
}

test("media scope requires both an explicit ESG subject and actual event or analytical context", () => {
  for (const material of [item("APEC leaders meet in Shenzhen", "Trade and inflation dominate discussions."),
    item("Oil prices rise on conflict fears", "Energy stocks rally and markets assess risk."),
    item("Minister's climate visit", "Greetings and a banquet are planned."),
    item("Financial report", "Analysts discuss the stock market and company earnings.")]) {
    assert.equal(isWithinSourceScope(material, scope, now), false, material.title);
  }
  for (const material of [item("COP31 climate finance pledges fall", "Analysis examines funding data and adaptation costs."),
    item("APEC proposes green finance mechanism", "Members published the draft with a reporting target."),
    item("气候资金如何分配", "研究分析各国融资承诺与资金缺口的分歧。"),
    item("矿坑里长出好风景", "矿山关停后遗留污水污染与山体损毁，生态修复项目明确治理责任。")]) {
    assert.equal(isWithinSourceScope(material, scope, now), true, material.title);
  }
});

test("Google discovery remains T2 and substantive due diligence and case evidence is retained", () => {
  assert.equal(sourceTierFor({ type: "rss", url: "https://news.google.com/rss/search?q=ESG" } as SourceConfig), "T2");
  assert.equal(sourceTierFor({ type: "rss", url: "https://example.com/rss" } as SourceConfig), "T1_5");
  assert.equal(isWithinSourceScope(item("From voluntary to mandatory: UK human rights due diligence"), scope, now), true);
  assert.equal(isWithinSourceScope(item("上交所发布沪市出海企业ESG管理实践案例集"), scope, now), true);
});

test("host identity, stable article pages and real dates are mandatory for scoped sources", () => {
  const valid = item("Climate funding analysis");
  for (const url of ["https://example.com.evil.test/news", "https://outside.test/news", "javascript:alert(1)", "https://u:p@example.com/news", "https://example.com/live/climate"]) {
    assert.equal(isWithinSourceScope({ ...valid, articleUrl: url }, scope, now), false);
  }
  for (const publishedAt of ["", "unknown", "2026-12-20"]) assert.equal(isWithinSourceScope({ ...valid, publishedAt }, scope, now), false);
  assert.equal(isWithinSourceScope(item("COP31 live: climate funding analysis"), scope, now), false);
  assert.equal(isWithinSourceScope({ ...valid, articleUrl: "https://news.example.com/report" }, scope, now), true);
});

test("invalid scope configuration fails closed; legacy sources retain their existing behavior", () => {
  const material = item("Climate funding analysis");
  assert.equal(isWithinSourceScope(material, { ...scope, allowedHosts: [] }, now), false);
  assert.equal(isWithinSourceScope(material, { ...scope, excludeTitlePatterns: ["["] }, now), false);
  assert.equal(isWithinSourceScope(item("ordinary unrelated news"), undefined, now), true);
  assert.equal(isWithinSourceScope(item("APEC general economic outlook", "A chapter discusses climate finance."), { ...scope, requireTopicInTitle: true }, now), false);
  assert.equal(isWithinSourceScope(item("APEC climate finance analysis"), { ...scope, requireTopicInTitle: true }, now), true);
});

test("a fallback cannot replace the parent source's strict ESG scope", () => {
  const source: SourceConfig = { id: "strict", name: "Strict source", url: "https://example.com", type: "rss", contentType: "观点", region: "全球", scope,
    fallbacks: [{ name: "Alternate", url: "https://outside.test/feed", type: "rss", scope: { profile: "esg-substantive-v1", allowedHosts: ["outside.test"] } }] };
  const fallback = buildFallbackSources(source)[0];
  assert.deepEqual(fallback.scope, scope);
  assert.equal(isWithinSourceScope({ ...item("Climate funding analysis"), articleUrl: "https://outside.test/article" }, fallback.scope, now), false);
});
