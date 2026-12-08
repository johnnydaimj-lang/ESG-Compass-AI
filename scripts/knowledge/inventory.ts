import { load } from "cheerio";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import world from "../../data/world-map-asset.json";
import { countryLabel } from "../../lib/world-regions";
import { getAllZones } from "../../lib/zones-store";
import { resolveKnowledgeEvidence } from "../../lib/knowledge-policy";
import { knowledgeTimeline } from "../../lib/knowledge-browser";
import systemsEvidence from "../../data/knowledge-systems.json";
import { resolveKnowledgeSystems } from "../../lib/knowledge-systems";

async function main() {
  const url = "https://www.ifrs.org/ifrs-sustainability-disclosure-standards-around-the-world/use-by-jurisdiction/";
  const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw new Error(`Registry HTTP ${response.status}; retain previous inventory`);
  const $ = load(await response.text());
  const registry = new Map<string, { label: string; url: string; type: string }>();
  $("a[href]").each((_, element) => {
    const href = $(element).attr("href")!;
    if (!/sustainability-jurisdictions\/pdf-(profiles|snapshots)\/.*\.pdf/i.test(href)) return;
    const full = new URL(href, url).href;
    registry.set(full, { label: $(element).text().trim() || href.split("/").pop()!, url: full, type: href.includes("pdf-profiles") ? "profile" : "snapshot" });
  });
  if (registry.size < 15) throw new Error("Registry parse incomplete; retain previous inventory");
  const asOf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
  const evidence: unknown = JSON.parse(readFileSync("data/knowledge-policy-evidence.json", "utf8"));
  const references = resolveKnowledgeEvidence(evidence, "esg-disclosure", asOf).policies.filter((entry) => entry.fresh);
  const en = new Intl.DisplayNames(["en"], { type: "region" });
  const alias: Record<string, string> = { "china": "cn", "hong-kong-sar": "hk", "hong-kong": "hk", "chinese-taipei": "tw", "south-korea": "kr", "turkiye": "tr" };
  const catalogue = [...registry.values()].map((item) => {
    const slug = item.url.split("/").pop()!.replace(/-ifrs-(profile|snapshot)\.pdf.*/, "");
    const id = alias[slug] || world.countryIds.find((code) => /^[a-z]{2}$/.test(code) && en.of(code.toUpperCase())?.toLowerCase().replace(/[^a-z]+/g, "-") === slug);
    return { ...item, countryId: id || null, reviewState: "indexed_only", note: "仅核对索引，未将profile/snapshot当作当地法条或完整现行义务。" };
  });
  const targets = world.countryIds.filter((id) => !["hk", "mo", "tw"].includes(id)).map((id) => {
    const grouped = id === "cn" ? ["cn", "hk", "mo", "tw"] : [id];
    const docs = references.filter((item) => item.countryIds.some((code) => grouped.includes(code)) && item.region !== "欧盟");
    return { countryId: id, region: countryLabel(id), state: docs.length ? "partial_verified" : "not_locally_reviewed", evidenceIds: docs.map((item) => item.id),
      registryUrls: catalogue.filter((item) => item.countryId && grouped.includes(item.countryId)).map((item) => item.url) };
  });
  const zoneCoverage = getAllZones().map(({ id }) => {
    const { policies } = resolveKnowledgeEvidence(evidence, id, asOf);
    const systems = resolveKnowledgeSystems(systemsEvidence, id, policies, asOf);
    const dated = knowledgeTimeline(policies);
    const datedIds = new Set(dated.map((entry) => entry.policy.id));
    return {
      zoneId: id,
      references: policies.length,
      documentSystems: systems.length,
      officialAttachments: policies.reduce((n, item) => n + (item.fresh ? item.attachments?.length || 0 : 0), 0),
      needsReviewSystemIds: systemsEvidence.groups.filter((g) => g.zoneId === id && !systems.some((s) => s.id === g.id)).map((g) => g.id),
      reviewedRegions: [...new Set(policies.filter((entry) => entry.fresh && entry.countryIds.length).map((entry) => entry.region))].sort(),
      historicalNodes: dated.length,
      earliestNode: dated.at(-1)?.date ?? null,
      undatedEvidenceIds: policies.filter((entry) => !datedIds.has(entry.id)).map((entry) => entry.id),
      needsReviewEvidenceIds: policies.filter((entry) => !entry.fresh).map((entry) => entry.id),
    };
  });
  const globalReferences = references.filter((item) => item.region === "全球").map(({ id, title, issuer, sourceUrl, documentVersion, reviewedOn }) => ({ id, title, issuer, sourceUrl, documentVersion, reviewedOn }));
  const snapshot = { version: 1, asOf, registryUrl: url, scope: "全球信披官方索引、国际标准与框架、地图导航地区缺口与各专区已登记资料的时间线盘点。辖区索引仅供发现，国际标准及欧盟共同制度不计为国家本地完成。", catalogue, globalReferences, targets, zoneCoverage,
    phases: ["第一批：亚洲、北美重点市场及既有欧盟/英国/大洋洲基线", "第二批：其余亚洲、欧洲成员国及大洋洲本地要求", "第三批：非洲、拉丁美洲、中东与其余地区"],
    monthlyRule: "每月复核全部已登记官方依据并重扫官方索引；未覆盖地区按大洲补齐，未完成项保留缺口，不填造完成日期。" };
  mkdirSync("data/research", { recursive: true });
  writeFileSync(`data/research/disclosure-coverage-inventory-${asOf}.json`, JSON.stringify(snapshot, null, 2) + "\n");
  console.log(JSON.stringify({ asOf, indexedProfiles: catalogue.length, navigationTargets: targets.length, partiallyReviewedTargets: targets.filter((item) => item.state === "partial_verified").length, zoneCoverage }));
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
