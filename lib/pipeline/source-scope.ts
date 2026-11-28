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
  "气候", "碳排放", "降碳", "减排", "碳市场", "碳移除", "碳中和", "碳达峰", "化石燃料", "清洁能源", "可再生能源", "能源转型",
  "生物多样性", "生态修复", "生态环境", "环境治理", "污染", "污水", "粉尘", "水质", "湿地", "自然保护",
  "劳工", "人权", "强迫劳动", "安全生产", "绿色金融", "绿色债券", "绿色建筑", "可持续", "塑料", "水资源", "废弃物",
];
const EVIDENCE = [
  "due diligence", "case study", "case studies", "案例",
  "analysis", "research", "study", "data", "report", "finds", "evidence", "dispute", "disagreement", "draft", "text",
  "rule", "standard", "regulation", "fund", "financ", "pledge", "mechanism", "registry", "target", "cost", "risk", "impact",
  "investment", "project", "damage", "loss", "enforcement", "treaty", "warn", "agreement", "signed",
  "分析", "研究", "数据", "报告", "发现", "证据", "争议", "分歧", "草案", "条款", "文本", "标准", "规则", "机制", "核查",
  "资金", "融资", "基金", "承诺", "目标", "成本", "风险", "影响", "投资", "项目", "损失", "损毁", "关停", "整改", "处罚", "监管", "披露", "修复", "治理", "建设",
];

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
    return TOPICS.some((term) => value.includes(term)) && EVIDENCE.some((term) => value.includes(term));
  } catch { return false; }
}
