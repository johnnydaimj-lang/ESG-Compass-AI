// ESG Compass — 知识专区主题政策聚合（发布快照派生）
// 不再维护静态条目，统一从发布快照中的政策内容实时筛选。

import { getAllContents, type ContentItem } from "./esg-data";
import { getZoneKeywords } from "./zones-store";
import { loadFilterRules } from "./filter-rules";
import { isFeedEligible } from "./feed-policy";

const rules = loadFilterRules();
const REGULATION_TYPES = new Set(rules.regulations?.contentTypes?.length ? rules.regulations.contentTypes : ["政策"]);

// Editorial decisions for the Recent Updates panel, keyed by publication ID.
const DISCLOSURE_REPORT_EXCLUSIONS = new Set([
  "src-kr2sdj", "src-1dpcx1e", "src-1rw4b3g", // The same accounting reform plan.
  "src-101qcvv", // Shanghai energy subsidy.
  "src-9siz54", // UK business and human rights commentary.
]);

function matchesRecentUpdates(zoneId: string, item: ContentItem, keywordMatch: boolean) {
  // Activity selections have their own reviewed evidence contract. Never
  // repopulate that panel from broad conference keywords or policy articles.
  if (zoneId === "esg-events") return false;
  if (zoneId === "climate-risk") {
    const signal = /气候|温室气体|碳(?:排放|市场|税|价|边境)|极端(?:天气|高温|降雨)|洪水|山火|热浪|干旱|风暴|海平面|\bclimate\b|global warming|greenhouse|carbon.{0,12}(?:pric|tax|emission|market|border)|\b(?:flood|heatwave|wildfire|drought|storm)\b|sea.level/i;
    if ([item.title, item.titleZh].some(text => typeof text === "string" && signal.test(text))) return true;
    return /^(?:通知|公告|征求意见(?:通知)?|Notice|Consultation)[：:\s\d年第号.\-]*$/i.test(item.titleZh || item.title)
      && [item.summary, item.summaryZh].some(text => typeof text === "string" && signal.test(text));
  }
  if (zoneId === "green-finance" || zoneId === "esg-rating") {
    const signal = zoneId === "green-finance"
      ? /绿色金融|可持续金融|转型(?:金融|融资|债券)|(?:绿色|可持续(?:发展)?|社会责任|气候|碳中和).{0,8}(?:债券|贷款|融资|信贷)|(?:ESG|碳|可持续发展).{0,4}挂钩.{0,6}(?:债券|贷款|融资)|\b(?:green|social|sustainability|sustainable|transition|climate)[- ](?:bond|loan|financ|invest)|\bsustainability[- ]linked[- ](?:bond|loan|financ)|\b(?:EuGB|SLBP|SLLP)\b|(?:金融|融资|投资|绿色).{0,8}分类(?:法|标准|目录)/i
      : /(?:ESG|可持续(?:发展)?|环境|气候).{0,12}(?:评级|评分|评鉴|评鑑)|(?:评级|评分).{0,12}(?:ESG|可持续)|\b(?:ESG|sustainability|climate|environmental).{0,24}(?:rating|score|assessment)|\b(?:MSCI|Sustainalytics|EcoVadis|CDP|CSA)\b.{0,30}(?:评级|评分|方法|奖牌|问卷|rating|score|methodolog|medal)|\b(?:FTSE|S&P).{0,20}ESG/i;
    if ([item.title, item.titleZh].some((text) => typeof text === "string" && signal.test(text))) return true;
    return /^(?:通知|公告|征求意见(?:通知)?|Notice|Consultation)[：:\s\d年第号.\-]*$/i.test(item.titleZh || item.title)
      && [item.summary, item.summaryZh].some((text) => typeof text === "string" && signal.test(text));
  }
  if (zoneId === "biodiversity") {
    // A passing mention in a broad reform plan does not make nature the
    // subject of the event. Topic tags cannot establish that subject either.
    const signal = (text: string) => /生物多样性|自然(?:相关|保护|行动|信息|报告|目标)|生态(?:保护|修复|恢复)|物种|遗传资源|毁林|森林|\b(?:TNFD|SBTN|GBF)\b|biodiversity|nature[- ](?:related|positive|report|disclos|conserv|restor)|deforestation|ecosystem|genetic resources|\bforest\b/i.test(text);
    if ([item.title, item.titleZh].some((text) => typeof text === "string" && signal(text))) return true;
    // Only a genuinely unspecified notice may rely on its summary. A named
    // accounting, insurance or supply-chain policy is not an unspecified notice.
    const title = item.titleZh || item.title;
    return /^(?:通知|公告|征求意见(?:通知)?|Notice|Consultation)[：:\s\d年第号.\-]*$/i.test(title)
      && [item.summary, item.summaryZh].some((text) => typeof text === "string" && signal(text));
  }
  if (zoneId === "esg-disclosure") {
    if (DISCLOSURE_REPORT_EXCLUSIONS.has(item.id)) return false;
    // Generic disclosure wording, topic tags and a regulator's name do not
    // establish relevance to sustainability reporting.
    const signal = (text: string) => (
      /(?:ESG|可持续(?:发展)?|非财务).{0,24}(?:信披|披露|报告)/i.test(text)
      || /(?:气候(?:相关)?|自然(?:相关)?|温室气体).{0,24}(?:信披|披露)/i.test(text)
      || /(?:企业|公司).{0,12}(?:气候|自然|温室气体).{0,12}报告|气候.{0,12}报告.{0,12}(?:规则|准则|路线图|义务|豁免|要求|指南|截止)/i.test(text)
      || /(?:sustainab(?:ility|le)|non[- ]financial).{0,35}(?:report|disclos)|(?:climate|nature)[- ]related.{0,25}(?:reporting|disclos)/i.test(text)
      || /\b(?:CSRD|ESRS|SFDR|BRSR|TCFD)\b|\bIFRS\s*S[12]\b/i.test(text)
      || /(?:分类法|分类标准).{0,16}(?:披露|报告)|(?:digital sustainability|数字可持续(?:性)?).{0,16}(?:taxonomy|分类法)/i.test(text)
      || /\b(?:GRI|ISSB|SASB|TNFD)\b.{0,60}(?:standard|report|disclos|framework|准则|标准|报告|披露|框架)/i.test(text)
    );
    if ([item.title, item.titleZh].some((text) => typeof text === "string" && signal(text))) return true;
    // A generic notice can explain its actual subject in the summary. A
    // specific unrelated headline cannot be rescued by publisher boilerplate.
    const title = item.titleZh || item.title;
    return /^(?:关于|公告|通知|征求意见|Notice\b|Consultation\b)/i.test(title)
      && [item.summary, item.summaryZh].some((text) => typeof text === "string" && signal(text));
  }
  if (zoneId === "labor-human-rights" && item.id === "src-9siz54") return true;
  return keywordMatch;
}

export function knowledgeReportRegion(zoneId: string, item: Pick<ContentItem, "id" | "region">) {
  return zoneId === "labor-human-rights" && item.id === "src-9siz54" ? "英国" : item.region;
}

function contentText(item: ContentItem): string {
  return `${item.title} ${item.titleZh || ""} ${item.summary} ${item.summaryZh || ""} ${item.esgTopic} ${item.region}`.toLowerCase();
}

function isRegulation(item: ContentItem): boolean {
  return REGULATION_TYPES.has(item.contentType);
}

// One request can query several topics without repeating eligibility checks,
// text construction and sorting for each card. No persistent derived cache.
export function createRegulationLookup(contents: readonly ContentItem[]) {
  const candidates = contents.filter((item) => isFeedEligible(item) && isRegulation(item))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .map((item) => ({ item, text: contentText(item) }));
  return (zoneId: string, limit = 8, scope?: "recent-updates"): ContentItem[] => {
    const keywords = getZoneKeywords(zoneId).map((keyword) => keyword.toLowerCase());
    return candidates.filter(({ item, text }) => {
      const keywordMatch = keywords.some((keyword) => text.includes(keyword));
      return scope === "recent-updates" ? matchesRecentUpdates(zoneId, item, keywordMatch) : keywordMatch;
    })
      .slice(0, limit).map(({ item }) => item);
  };
}

export function getRegulationsForZone(zoneId: string, limit = 8, scope?: "recent-updates"): ContentItem[] {
  return createRegulationLookup(getAllContents())(zoneId, limit, scope);
}
