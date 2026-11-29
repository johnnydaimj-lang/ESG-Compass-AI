import { readPublishedContents, writePublishedContents } from "../lib/publication-store";
// Assistant checked EUR-Lex 52026XC06262 and TRON AD768, 2026-11-29.
// Preserve the ordinary dual-LLM score and recommendation decision from RSS ingestion.
const contents = readPublishedContents();
const item = contents.find(x => x.id === "src-mq9w6v");
if (!item || !item.articleUrl?.includes("caseId=2927")) throw new Error("Collect AD768 before enrichment");
item.titleZh = "欧盟对中国及新加坡可持续航空燃料启动反倾销调查";
item.summaryZh = "欧盟委员会于2026年11月27日发布立案公告，对原产于中国和新加坡的可持续航空燃料（SAF）启动反倾销调查。案件编号AD768，投诉由欧洲生物柴油委员会于10月15日提出。调查涵盖可再生原料或废物流制得、以纯品或混合形式进口的SAF，倾销及损害调查期为2025年7月1日至2026年6月30日。利害关系方可在公告发布后10日内就产品范围提交意见、37日内评论投诉及立案；本次为调查启动，并非已裁定倾销或征收反倾销税。";
const notice = "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:52026XC06262";
item.sourceRefs = (item.sourceRefs || []).filter(x => x.sourceUrl !== notice);
item.sourceRefs.push({ sourceName: "欧盟委员会／欧盟官方公报", title: "C/2026/6262：SAF反倾销立案公告", sourceUrl: notice, publishedAt: "2026-11-27" });
writePublishedContents(contents);
console.log(JSON.stringify({ id: item.id, date: item.publishedAt, score: item.pipeline?.score, recommended: item.recommended, summaryLength: item.summaryZh.length }));
