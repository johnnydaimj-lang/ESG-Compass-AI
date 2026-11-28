# ESG 筛选与关联评测操作说明

2026-11-28 第二批：原集保留，新增独立补充版本 `m0-33730fa2fbcf-supp-0b0febe8`，含128条材料与44对关系（共172个待复核案例）。新增四对官方历史阶段候选和八条源页面反例。来源、日期与定位见 [补充包](../data/evaluation/m0-33730fa2fbcf-supp-0b0febe8/source-supplement.md)，不是当前法律状态或专业gold。

补充流程：`npm run evaluation:supplement` 只创建新版本/派生文件，不覆盖原集和既有标注；重复运行保留补充集review与最初父集审计。`supplement-latest.json`单独指向新集，原latest不变。对新集运行 `evaluation:preannotate` 与 `evaluation:run` 时使用 `--dataset=data/evaluation/m0-33730fa2fbcf-supp-0b0febe8/dataset.json`。每份报告附当前规则文件哈希，避免仅用未提交变更之前的Git HEAD冒充实际规则版本。

四个新增事项先对原集作已知别名交叉检查，开发集未命中；留出集有一条毁林主题提示，不能因此认定英国与欧盟政策为同事项。别名检查不是完整语义独立性证明，专业复核仍需核对事项身份。新源材料无历史pipeline评分，重放明确报 `not_scored_in_publication_snapshot`，不补0分预测、独立评分或模型准确率。缺失的源页面日期保留为空；摘要为短概述而非完整原文。

补充集采样桶的留出阶段候选已达到4对，但专业复核仍为0，故原有“专业验收未完成”结论不变。采样配额满足不等于gold分布、统计代表性或发布门槛通过。

2026-11-28；对应 [产品改进计划](PRODUCT_IMPROVEMENT_PLAN.md) M0。已实现离线样本准备、冻结快照重放和外部预测结果比较；未实现自动专业标注或新的 LLM 评分试验。工具不读写正式发布快照，不触发采集、付费模型请求或部署，不修改30/45/75门槛。

## 当前产物与状态

- 数据集 `data/evaluation/m0-33730fa2fbcf/dataset.json`：120条真实材料和40对关系候选，开发/留出各60条材料、20对关系，引用154条不同的真实记录，全部 pending。
- `review-pack.md`：供复核阅读的标题、摘要和原链接，隐藏原评分、精选结果与推荐理由。摘要来自现有快照，不表示已逐篇核验原文。
- `development-inputs.json` / `holdout-inputs.json`：白名单导出的模型输入，不含 gold、原分数、精选、推荐理由、storyId 或采样类别。不要将完整 dataset.json 发给候选模型作判断输入。
- `baseline.json` / `baseline.md`：现行快照重放与完整快照规则审计，不是新一轮 LLM 评分。专业指标为 null，发布门槛状态 not_assessed。
- `preannotations.json` / `preannotations.md`：按用户选择提供的规则辅助草案，160份全部pending_review；不读取原分数或精选作建议，不修改review，不进入gold。建议只涉及排除候选、补材料/编辑或交专业复核，精选建议始终未判定。
- `data/evaluation/release-inventory-2026-11-28.json`：线上HTTP/公开状态与本地未提交修复差异，未记录凭据。

现行完整快照2,852条，公开693条，公开精选28条；未发现越界评分或精选分数/源等级违规。1条内部历史精选标记记录 `src-16cfn1p` 被公开质量门槛拦截：中英文摘要均基本复述标题。它不在公开合格池，不属于公开泄漏；待补真实报告内容，不凭标题扩写摘要。本批不修改该记录或发布快照。

采样类别只是启发式分桶。当前留出集“阶段变化”桶0/4，已在samplingGaps明确记录，近似重复候选补足了关系总数。40对不等于五类均满足目标，仍需补充真实不同阶段事项并复核；不能把同主题报道改名为阶段样本凑数。既有聚类与URL分组只能防止已知重叠，不能保证尚未识别的跨语言/跨期事项完全独立。

## 准备与重放

```powershell
npm.cmd run evaluation:prepare
npm.cmd run evaluation:preannotate
npm.cmd run evaluation:run
```

prepare按当前发布内容哈希创建目录。重复运行同一快照时验证并保留既有dataset及review，不覆盖标注，只更新派生的盲输入；新快照创建新目录，不静默移植旧标签。latest.json仅是内部指针。不要编辑冻结materials及其hash；材料发生事实修订时创建新样本版本，并重新核验标签。

本批样本来自已入库材料，不能覆盖已被上游删除的会务、招聘等全部噪声，也不能测量完全漏收事件。noise-or-other只是剩余采样桶，不能自动当作负例；需另补真实上游反例与独立重要事件清单，才可用于更完整的筛选评测。

run默认读取latest指向的数据集；无外部预测时按冻结记录的isFeedEligible、recommended及storyId重放。两条材料同故事只输出same_story_unresolved，绝不因此声称它们是实质进展。当前提示词哈希只作为运行上下文，不能追认历史模型/提示词或双次分数；历史缺失的调用成本也不补造。

## 专业复核规范

只改对应case.review。pending为尚未复核；有争议用disputed。两者expected必须null，不进入专业指标。reviewed至少需要：

| 字段 | 要求 |
| --- | --- |
| reviewer | 实际复核者标识，可使用内部角色编号；不得填写模型作为唯一复核者 |
| reviewedAt | 实际复核日期/时间，ISO格式 |
| evidence | 每条材料至少一项具体来源URL与locator，注明段落、页码或可复查原句位置；关系样本至少两项 |
| matterIds | 核实的事项身份；同一事项跨开发/留出将直接报错，需按事项调整划分或替换候选 |
| reason | 说明专业判断依据及不确定性，不能只写“分数高”或“官方来源” |
| expected | selection为feed/curated两个布尔值；relation为具体关系，见下文 |

工具验证字段、哈希和已知事项重叠，不验证填写者的真实身份，也不能自动判断证据是否充分。复核状态是可审计的人工声明，实际专业复核与责任不能由字段替代。

材料标签含义：feed表示值得进入公开事件流且材料质量足够；curated表示应优先推荐，curated=true要求feed=true。缺事实材料时不得因原分数高而标为可公开。检查范围、日期、主体、阶段、实际变化及摘要是否支持原文，不将调查等同处罚、未来安排等同已实施、当事方宣传等同独立证实。

关系标签：same_occurrence为同一次具体事实的多份报道；progress为同事项不同的、确已发生的实质进展；interpretation为有具体证据支撑的原文与解读关系；unrelated为不应建立上述关联。主题相同或同一公司不足以证明进展，新增解读不成为政策节点。不同关系可能同属持续事项，但不能互相替代。

开发集用于修正规则/提示词；候选冻结后才查看留出结果，不能按留出错误反复调参并仍称其独立。人工核实发现事项跨集合时，先修正划分并记录原因，不掩盖泄漏。

## 比较候选结果

外部预测JSON必须包含version=1、datasetId、runId、method、predictions。每条prediction包含caseId及对应盲输入的inputHash；selection给feed/curated布尔值，relation给上述关系或same_story_unresolved。调用失败可填error，不得删去失败的正样本。

```powershell
npm.cmd run evaluation:run -- --predictions=data/evaluation/candidate.json
npm.cmd run evaluation:run -- --predictions=data/evaluation/candidate.json --split=holdout
```

外部结果默认只评开发集，显式split=holdout才报告留出集；可用--dataset指定另一份冻结集。工具自身不调用模型，不验证外部声称的模型/费用。生成的comparison文件仍写在data/evaluation下，不接受公共快照输出路径。

缺少/失败预测保留在已复核样本分母，按关闭放行处理，并单独计数。输出feed/精选的TP/FP/FN/TN、精确率和召回；分母为零则null。关联分别输出精确类型匹配率、已确认正向关系的类型精确率/召回及未决数，不能用大量unrelated抬高准确率后宣称进展判断可靠。

返回码0只表示评测运行完成，不表示质量目标或发布验收通过。当前gate始终为not_assessed，需要结合人工样本覆盖、关键反例、错误性质、预算和产品任务验收；本工具不为生产流水线开绿灯。候选比较按runHash与split分别保存，记录datasetHash，便于复跑。

## 下一步

补充留出集真实阶段变化候选，完成专业复核和争议裁决，再测基线及同输入候选。M0未完成专业部分前，不使用当前快照标记自证准确率，不改门槛、不启用新主题源、不批量重聚历史库。后续主题发现与CLIMADA只可先做不影响公开结果的配置/数据准备。
