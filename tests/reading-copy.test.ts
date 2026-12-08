import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import type { ContentItem } from "../lib/contracts/content";
import { getHomeLead, getEventSummary, readingCopyBasis, parseGeneratedReadingCopy, extractHomeLead } from "../lib/reading-copy";
import { toHomeFeedItem } from "../lib/home-feed";
import { isFeedEligible } from "../lib/feed-policy";
import { parseReadingCopyScope } from "../lib/pipeline/item-scope";

const contents: ContentItem[] = JSON.parse(readFileSync("data/publication/contents.json", "utf8"));
const base = contents.find(isFeedEligible)!;
const summary = "监管机构公布新的企业环境信息披露安排，要求适用公司说明排放核算边界、治理责任和数据来源。相关报告将按企业类别分期提交，具体起始财年与核查安排需分别核对。该安排仍是征求意见草案，尚未成为已经生效的强制要求。";

test("home leads stay below 200 and preserve source qualifications", () => {
  const lead = extractHomeLead(summary);
  assert.ok(lead.length <= 200 && lead.length < summary.length);
  assert.ok(lead.includes("草案") && lead.includes("尚未"));
  assert.ok(lead.startsWith("监管机构"));
  assert.equal(extractHomeLead("确认了一项具体安排，相关企业可以在原始文件中查阅实施范围。"), "确认了一项具体安排，相关企业可以在原始文件中查阅实施范围。");
  assert.ok(extractHomeLead("长".repeat(240) + "。").length <= 200);
  const emojiLead = extractHomeLead("气候" + "🌏".repeat(180) + "。");
  assert.ok(emojiLead.length <= 200 && !/[\uD800-\uDBFF]…$/u.test(emojiLead));
  assert.equal(extractHomeLead("这是一项草案" + "长".repeat(220) + "。"), "");
  const title = "某机构发布新的环境信息披露安排";
  const detail = title + "。相关要求明确了排放数据的核算边界与责任分工，适用企业还须分别核对报告期间和提交节点。";
  assert.ok(!extractHomeLead(detail, 200, title).includes(title));
});

test("detail uses full editorial summary, never a clipped body translation", () => {
  const item = { ...base, summaryZh: summary, bodyZh: "未经摘要处理的正文开头。".repeat(100) };
  assert.equal(getEventSummary(item), summary);
  assert.notEqual(getHomeLead(item), getEventSummary(item));
});

test("generated copy binds to current material and invalidates after updates", () => {
  const item = { ...base, leadZh: "该公司将对供应商实行新的排放数据核查安排，并优先核对重点工厂的数据边界。", detailSummaryZh: summary };
  item.readingCopyBasis = readingCopyBasis(item);
  assert.equal(getHomeLead(item), item.leadZh);
  assert.equal(getEventSummary(item), summary);
  for (const patch of [{ summaryZh: "更新后摘要包含新的决定和实施范围，不能继续使用旧文案。" }, { title: "Changed" }, { sourceUrl: "https://example.org/new" }, { body: "new source text" }, { bodyZh: "新版译文。" }]) {
    const updated = { ...item, ...patch };
    assert.notEqual(readingCopyBasis(updated), item.readingCopyBasis);
    assert.equal(getEventSummary(updated), updated.summaryZh || updated.summary);
  }
});

test("home projection passes only resolved short lead, not detail or revision metadata", () => {
  const item = { ...base, leadZh: "该机构更新排放披露的工作安排，新增针对重点行业的数据核对要求，企业须按对应阶段准备。", detailSummaryZh: summary };
  item.readingCopyBasis = readingCopyBasis(item);
  const card = toHomeFeedItem(item);
  assert.equal(card.leadZh, item.leadZh);
  assert.equal(card.detailSummaryZh, undefined);
  assert.equal(card.readingCopyBasis, undefined);
  assert.equal(card.bodyZh, undefined);
  assert.equal(isFeedEligible(card), isFeedEligible(item));
  assert.equal(toHomeFeedItem({ ...item, summaryZh: summary }).leadZh, undefined, "stale generated leads do not enter home props");
  assert.equal(toHomeFeedItem({ ...base, leadZh: undefined, readingCopyBasis: undefined }).leadZh, undefined, "legacy excerpts must not duplicate every summary in hydration data");
});

test("one generated result supplies lead, longer detail and compatible <=300 summary", () => {
  const detail = summary + "企业需要明确内部核算责任，说明已经采用的方法，并按照适用财年整理支持材料。".repeat(7);
  assert.ok(detail.length > 300 && detail.length <= 600);
  const copy = parseGeneratedReadingCopy("环境信息披露安排调整", { leadZh: "监管机构调整了环境信息报告的内容与范围，企业需分别核对实施阶段和数据要求。", detailSummaryZh: detail });
  assert.ok(copy);
  assert.equal(copy.detailSummaryZh, detail);
  assert.ok(copy.leadZh.length <= 200 && copy.leadZh.includes("草案"));
  assert.ok(copy.summaryZh.length <= 300 && copy.summaryZh.includes("尚未"));
  assert.equal(parseGeneratedReadingCopy("测试标题", { detailSummaryZh: "长".repeat(601) + "。" }), null);
  assert.equal(parseGeneratedReadingCopy("测试标题", { detailSummaryZh: [summary] }), null);
  assert.equal(parseGeneratedReadingCopy("测试标题", { detailSummaryZh: "我们认为该项安排值得关注，读者需要立即采取行动。".repeat(3) }), null);
});

test("publication snapshot lead extraction changes neither scores nor public eligibility", () => {
  for (const item of contents.filter(isFeedEligible)) {
    const score = item.pipeline?.score;
    const legacySummary = item.summaryZh;
    assert.ok(getHomeLead(item).length <= 200);
    const legacyItem = { ...item, readingCopyBasis: undefined, detailSummaryZh: undefined };
    assert.equal(getEventSummary(legacyItem), item.summaryZh || item.summary);
    assert.ok(getEventSummary(item).length <= 600);
    assert.equal(item.summaryZh, legacySummary);
    assert.equal(item.pipeline?.score, score);
    assert.equal(isFeedEligible(toHomeFeedItem(item)), true);
  }
});

test("paid reading-copy enrichment is opt-in, explicitly scoped and cannot bypass public gates", () => {
  assert.equal(parseReadingCopyScope([], contents).readingCopyMode, false);
  assert.throws(() => parseReadingCopyScope(["--reading-copy"], contents), /up to four/);
  const five = contents.filter(isFeedEligible).slice(0, 5).map((item) => item.id);
  assert.throws(() => parseReadingCopyScope(["--reading-copy", `--ids=${five.join(",")}`], contents), /up to four/);
  const rejected = contents.find((item) => !isFeedEligible(item))!;
  assert.throws(() => parseReadingCopyScope(["--reading-copy", `--ids=${rejected.id}`], contents), /already-public/);
  const scope = parseReadingCopyScope(["--reading-copy", `--ids=${five[0]}`], contents);
  assert.equal(scope.readingCopyMode, true);
  assert.deepEqual([...scope.requestedIds!], [five[0]]);
});
