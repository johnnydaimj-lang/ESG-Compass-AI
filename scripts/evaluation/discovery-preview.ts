import { readFileSync, writeFileSync } from "node:fs";
import { compileDiscoveryDraft, type DiscoveryDraftPlan } from "../../lib/discovery/task-plan";
const plan = JSON.parse(readFileSync("data/evaluation/discovery-task-drafts.json", "utf8")) as DiscoveryDraftPlan;
const tasks = compileDiscoveryDraft(plan);
writeFileSync("data/evaluation/discovery-query-preview.json", JSON.stringify({ version: 1, status: "preview_only", requestsMade: 0, tasks }, null, 2) + "\n");
writeFileSync("data/evaluation/discovery-query-preview.md", ["# ESG 主题搜索任务预览", "",
  "六组任务均未启用或排程。本命令不联网、不付费、不写正式信源或发布数据；数量上限按同任务多查询合计。", "",
  ...tasks.flatMap((task) => [`## ${task.taskId} ${task.topic}`, "", `窗口${task.lookbackDays}天，合计最多${task.sharedTaskCaps.candidates}个候选、${task.sharedTaskCaps.evidenceFetches}次证据补齐。`, "",
    ...task.queries.flatMap((q) => [`${q.locale}：[查询预览](${q.url})`, "", q.query, ""]),
    ...task.evidenceRequirements.map((e) => `- ${e}`), ""]),
  "英文/中文和US/GB/CN索引设置只表示初始发现范围，不代表全球覆盖。下一步需小规模影子试采，记录质量与单位成本，再决定是否排程。", "",
].join("\n"));
console.log(JSON.stringify({ tasks: tasks.length, queries: tasks.reduce((n, t) => n + t.queries.length, 0), requestsMade: 0, enabled: 0 }));
