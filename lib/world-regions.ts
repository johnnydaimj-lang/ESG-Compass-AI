// 专区地区 → 地图图形编码；底图还含非 ISO 的岛屿编码。

export const CHINA_REGIONS = ["中国大陆", "中国香港", "中国澳门", "中国台湾"] as const;
export const CHINA_MAP_IDS = ["cn", "hk", "mo", "tw"] as const;
export const REGION_LABELS = ["全球", "中国", "欧盟", "美国", "英国", "新加坡", "日本", "韩国", "印度", "澳大利亚", "亚洲", "国际", "巴西", "加拿大"];

import countryNames from "@/data/world-country-labels.json";

export const REGION_COUNTRY_IDS: Record<string, string[]> = {
  全球: [],
  国际: [],
  欧盟: [
    "at", "be", "bg", "hr", "cy", "cz", "dk", "ee", "fi", "fr",
    "de", "gr", "hu", "ie", "it", "lv", "lt", "lu", "mt", "nl",
    "pl", "pt", "ro", "sk", "si", "es", "se",
  ],
  美国: ["us"],
  英国: ["gb"],
  新加坡: ["sg"],
  日本: ["jp"],
  韩国: ["kr"],
  印度: ["in"],
  澳大利亚: ["au"],
  中国大陆: ["cn"],
  亚洲: ["cn", "hk", "in", "id", "jp", "kr", "my", "ph", "sg", "th", "vn", "tw"],
  巴西: ["br"],
  加拿大: ["ca"],
  中国香港: ["hk"],
  中国澳门: ["mo"],
  中国台湾: ["tw"],
  新西兰: ["nz"],
  南非: ["za"],
  墨西哥: ["mx"],
  马来西亚: ["my"],
  印度尼西亚: ["id"],
  瑞士: ["ch"],
};

const REGION_ALIASES: Record<string, string> = {
    中国: "中国大陆", 中國: "中国大陆", 中国大陆: "中国大陆", 中國大陸: "中国大陆", 中国内地: "中国大陆", 内地: "中国大陆", 大陆: "中国大陆", China: "中国大陆", "Mainland China": "中国大陆",
    香港: "中国香港", 中国香港: "中国香港", 中國香港: "中国香港", 香港特别行政区: "中国香港", 香港特別行政區: "中国香港", "Hong Kong": "中国香港",
    澳门: "中国澳门", 澳門: "中国澳门", 中国澳门: "中国澳门", 中國澳門: "中国澳门", 澳门特别行政区: "中国澳门", 澳門特別行政區: "中国澳门", 中国澳门特别行政区: "中国澳门", Macao: "中国澳门", Macau: "中国澳门",
    台湾: "中国台湾", 台灣: "中国台湾", 中国台湾: "中国台湾", 中國台灣: "中国台湾", Taiwan: "中国台湾",
};

export function normalizeRegion(value?: string): string {
  const v = String(value || "").trim();
  if (!v) return "全球";
  if (REGION_ALIASES[v]) return REGION_ALIASES[v];
  // Mixed or unknown Chinese jurisdiction labels remain unassigned, rather
  // than borrowing rules from the first matching substring.
  if (/[中港澳台臺]/.test(v)) return v;
  if (v.includes("欧盟") || /^eu\b/i.test(v)) return "欧盟";
  if (v.includes("美国")) return "美国";
  if (v.includes("英国") || /^uk\b/i.test(v)) return "英国";
  if (v.includes("新加坡")) return "新加坡";
  if (v.includes("日本")) return "日本";
  if (v.includes("韩国")) return "韩国";
  if (v.includes("印度尼西亚")) return "印度尼西亚";
  if (v.includes("印度")) return "印度";
  if (v.includes("澳大利亚") || v.includes("澳洲")) return "澳大利亚";
  if (v.includes("亚洲")) return "亚洲";
  if (v.includes("巴西")) return "巴西";
  if (v.includes("加拿大")) return "加拿大";
  return v;
}

export function regionCountryIds(region: string): string[] {
  if (region === "中国") return [...CHINA_MAP_IDS];
  return REGION_COUNTRY_IDS[normalizeRegion(region)] || [];
}

// Country-level navigation is separate from document-level legal applicability.
export function regionDisplayName(region: string): string {
  const normalized = normalizeRegion(region);
  return (CHINA_REGIONS as readonly string[]).includes(normalized) ? "中国" : normalized;
}

export function countryLabel(id: string): string {
  if ((CHINA_MAP_IDS as readonly string[]).includes(id)) return "中国";
  return (countryNames as Record<string, string>)[id] || "未命名地区";
}

export function countryIdForRegion(region: string): string | undefined {
  return Object.keys(countryNames).find((id) => countryLabel(id) === region);
}

export function validChinaJurisdiction(region: string, countryIds: readonly string[]): boolean {
  const normalized = normalizeRegion(region);
  if (!(CHINA_REGIONS as readonly string[]).includes(normalized)) {
    if (/中国|中國|大陆|大陸|内地|內地|香港|澳门|澳門|台湾|台灣/.test(region)) return false;
    return ["全球", "国际", "亚洲"].includes(normalized) || !countryIds.some((id) => ["cn", "hk", "mo", "tw"].includes(id));
  }
  return countryIds.length === 1 && countryIds[0] === REGION_COUNTRY_IDS[normalized][0];
}

// Prefer country-specific records to EU/Asia aggregates. This does not establish legal applicability.
export function mapRegionForCountry(id: string, regions: readonly string[]): string {
  if ((CHINA_MAP_IDS as readonly string[]).includes(id)) return "中国";
  const matches = regions.filter((region) => regionCountryIds(region).includes(id));
  return matches.sort((a, b) => regionCountryIds(a).length - regionCountryIds(b).length || a.localeCompare(b))[0] || countryLabel(id);
}
