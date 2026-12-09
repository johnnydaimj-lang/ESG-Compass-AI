import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { checkActivityDocument } from "../../lib/activity-document-check";

async function main() {
  const data = JSON.parse(readFileSync("data/knowledge-activities.json", "utf8"));
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
  const urls = [...new Set<string>(data.entries.filter((x: any) => x.kind === "report" && x.report?.fullText === true).map((x: any) => x.report.downloadUrl))];
  if (urls.length > 20 || !Array.isArray(data.documentHosts)) throw new Error("Invalid document registry or scan exceeds cap");
  const path = "data/knowledge-monitor/activity-document-checks.json";
  const previous = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")).checks || [] : [];
  const checks = [];
  for (const url of urls) {
    const prior = previous.filter((x: any) => x.url === url && x.checkedOn === day);
    const check = prior.length === 1 ? prior[0] : await checkActivityDocument(url, data.documentHosts, day);
    checks.push(check);
    console.log(JSON.stringify({ url, reusedToday: prior.length === 1, downloadable: !check.error }));
  }
  mkdirSync("data/knowledge-monitor", { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify({ version: 1, checks }, null, 2) + "\n");
  renameSync(temporary, path);
  console.log(JSON.stringify({ checked: checks.length, downloadable: checks.filter(x => !x.error).length, failed: checks.filter(x => x.error).map(x => ({ url: x.url, error: x.error })) }));
  if (checks.some(x => x.error)) process.exitCode = 1;
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
