import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { compileDiscoveryDraft, type DiscoveryDraftPlan } from "../../lib/discovery/task-plan";
import { runDiscoveryShadow } from "../../lib/discovery/shadow";
import { hashValue } from "../../lib/evaluation/quality";

async function main() {
  if (process.argv.length !== 3 || process.argv[2] !== "--live") throw new Error("Manual network sample requires: npm run discovery:shadow -- --live");
  const plan = JSON.parse(readFileSync("data/evaluation/discovery-task-drafts.json", "utf8")) as DiscoveryDraftPlan;
  compileDiscoveryDraft(plan);
  const publicationText = readFileSync("data/publication/contents.json", "utf8");
  const contents = JSON.parse(publicationText) as { articleUrl?: string }[];
  const report = await runDiscoveryShadow(plan, { knownUrls: contents.map((c) => c.articleUrl || "") });
  if (readFileSync("data/publication/contents.json", "utf8") !== publicationText) throw new Error("Publication changed concurrently; review sample context");
  const runId = report.observedAt.replace(/[:.]/g, "-");
  const directory = `data/evaluation/discovery-shadow/${runId}`;
  mkdirSync(directory, { recursive: true });
  writeFileSync(`${directory}/report.json`, JSON.stringify({ ...report, planHash: hashValue(plan), rulesHash: hashValue(readFileSync("lib/discovery/shadow.ts", "utf8")) }, null, 2) + "\n");
  writeFileSync(`${directory}/report.md`, ["# ESG 主题发现单次试采", "", `时间：${report.observedAt}；Google请求${report.requestsMade}次；正文核验0；模型调用0；入库0。`, "",
    "此为一次限量样本，任务仍disabled，不等于七天验证。主题命中只是规则初筛，实际事件及新颖性需原文核验。", "",
    "| 任务 | RSS原始条目 | 合并抽样 | 需原文核对的主题候选 | 与现有范围词表分歧 |", "| --- | ---: | ---: | ---: | ---: |",
    ...report.tasks.map((t) => `| ${t.topic} | ${t.metrics.rawFeedItems} | ${t.metrics.sampled} | ${t.metrics.topicCandidates} | ${t.metrics.snippetScopeDisagreements} |`), "",
    ...report.tasks.flatMap((t) => [`## ${t.topic}`, "", ...t.candidates.filter((c) => c.triage.disposition === "needs_original_evidence").slice(0, 3)
      .flatMap((c) => [`- [${c.title.replace(/[\[\]]/g, "")}](${c.articleUrl})`, `  索引日期：${c.publishedAt}；索引署名：${c.publisherName || "未知"}。仅发现链接，未核验原文。`]), ""]),
    "完整请求、失败、日期和初筛理由见同目录JSON。原始RSS全文未保存，不能将条目数作为搜索总命中量或全球覆盖率。", "",
  ].join("\n"));
  writeFileSync("data/evaluation/discovery-shadow-latest.json", JSON.stringify({ report: `${directory}/report.json` }, null, 2) + "\n");
  console.log(JSON.stringify({ directory, networkStatus: report.networkStatus, requestsMade: report.requestsMade, throttled: report.throttled, tasks: report.tasks.map((t) => ({ id: t.taskId, ...t.metrics,
    failedQueries: t.queryRuns.filter((q) => q.state !== "ok").length })) }));
  if (report.networkStatus === "all_queries_unavailable") process.exitCode = 1;
}
main().catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
