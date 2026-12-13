import type { RawMaterial } from "@/lib/contracts/pipeline";

export interface SourceScope {
  profile: "esg-substantive-v1";
  allowedHosts: string[];
  excludeTitlePatterns?: string[];
  excludeUrlPatterns?: string[];
  requireTopicInTitle?: boolean;
}

const TOPICS = [
  "climate", "carbon", "emissions", "fossil fuel", "renewable", "clean energy", "energy transition",
  "biodiversity", "deforestation", "pollution", "human rights", "forced labour", "forced labor", "worker safety",
  "green finance", "sustainable finance", "sustainability", "esg", "plastic waste", "water scarcity",
  "water stewardship", "water replenishment", "water security", "water reuse", "water consumption",
  "circular economy", "rare earth recycling", "materials recycling",
  "corporate governance", "independent directors", "shareholder rights", "shareholder proposal", "green bonds", "fiduciary duty",
  "nachhaltige unternehmensführung", "nachhaltigkeitsberichterstattung", "berichterstattung über klimabelange",
  "klimaberichterstattung", "konzernverantwortungsinitiative", "konfliktmineralien",
  "net-zero", "net zero", "1.5°c", "气温指数互换", "天气衍生", "生产安全",
  "气候", "碳排放", "降碳", "减排", "碳市场", "碳移除", "碳中和", "碳达峰", "化石燃料", "清洁能源", "可再生能源", "能源转型",
  "生物多样性", "生态修复", "生态环境", "环境治理", "污染", "污水", "粉尘", "水质", "湿地", "自然保护",
  "劳工", "人权", "强迫劳动", "安全生产", "绿色金融", "绿色债券", "绿色建筑", "可持续", "塑料", "水资源", "废弃物",
];
const EVIDENCE = [
  "due diligence", "case study", "case studies", "案例",
  "analysis", "research", "study", "data", "report", "finds", "evidence", "dispute", "disagreement", "draft", "text",
  "rule", "standard", "regulation", "fund", "financ", "pledge", "mechanism", "registry", "target", "cost", "risk", "impact",
  "investment", "project", "damage", "loss", "enforcement", "treaty", "warn", "agreement", "signed",
  "bundesgesetz", "verordnung", "vernehmlassung", "sorgfaltspflicht", "gesetzesentwurf", "botschaft",
  "分析", "研究", "数据", "报告", "发现", "证据", "争议", "分歧", "草案", "条款", "文本", "标准", "规则", "机制", "核查",
  "资金", "融资", "基金", "承诺", "目标", "成本", "风险", "影响", "投资", "项目", "损失", "损毁", "关停", "整改", "处罚", "监管", "披露", "修复", "治理", "建设",
];

// Preserve a short verbatim scope context across snapshot replay, not a full article archive.
export function sourceScopeExcerpt(body: string): string {
  const sentences = body.split(/(?<=[.!?。；])\s+/);
  const sentence = sentences.find((part) => TOPICS.some((topic) => part.toLowerCase().includes(topic)));
  if (!sentence) return body.slice(0, 280).trim();
  const positions = TOPICS.map((topic) => sentence.toLowerCase().indexOf(topic)).filter((index) => index >= 0);
  const start = Math.max(0, Math.min(...positions) - 80);
  return sentence.slice(start, start + 280).trim();
}

// Mandatory conjunction: publisher + identifiable ESG subject + event/analysis evidence.
// Conference names, broad economics and generic energy stories cannot qualify by themselves.
export function isWithinSourceScope(material: Pick<RawMaterial, "title" | "summary" | "body" | "articleUrl" | "publishedAt">, scope?: SourceScope, now = Date.now()): boolean {
  if (!scope) return true;
  if (scope.profile !== "esg-substantive-v1" || !Array.isArray(scope.allowedHosts) || !scope.allowedHosts.length) return false;
  try {
    const url = new URL(material.articleUrl || "");
    if (!/^https?:$/.test(url.protocol) || url.username || url.password
      || !scope.allowedHosts.some((host) => typeof host === "string" && !!host && (url.hostname === host || url.hostname.endsWith(`.${host}`)))) return false;
    const published = Date.parse(material.publishedAt);
    if (!Number.isFinite(published) || published > now + 86_400_000) return false;
    if (scope.excludeTitlePatterns?.some((pattern) => new RegExp(pattern, "i").test(material.title))) return false;
    if (scope.excludeUrlPatterns?.some((pattern) => new RegExp(pattern, "i").test(url.pathname))) return false;
    if (scope.requireTopicInTitle && !TOPICS.some((term) => material.title.toLowerCase().includes(term))) return false;
    const value = `${material.title} ${material.summary} ${material.body || ""}`.toLowerCase();
    // A named climate oscillation can describe physical risk without saying
    // "climate". Require both a hazard and concrete asset/sector exposure;
    // ordinary forecasts and a publisher's category tags are insufficient.
    const physicalRisk = /el ni[ñn]o|la ni[ñn]a|厄尔尼诺|拉尼娜/u.test(value)
      && /flood|drought|coastal|洪水|干旱|海岸/u.test(value)
      && /homes|infrastructure|insurance|agricultur|financial|资产|房屋|农业|基础设施/u.test(value);
    return (TOPICS.some((term) => value.includes(term)) || physicalRisk) && EVIDENCE.some((term) => value.includes(term));
  } catch { return false; }
}
