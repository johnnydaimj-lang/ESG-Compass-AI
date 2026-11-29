export interface CompanyLearning {
  mechanism: string;
  appliesWhen: string;
  checks: string[];
  caveat: string;
}

export function isCompanyLearning(value: unknown): value is CompanyLearning {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entry = value as Record<string, unknown>;
  const short = (text: unknown) => typeof text === "string" && text.trim().length > 0 && text.length <= 220;
  return short(entry.mechanism) && short(entry.appliesWhen) && short(entry.caveat)
    && Array.isArray(entry.checks) && entry.checks.length >= 1 && entry.checks.length <= 3 && entry.checks.every(short);
}
