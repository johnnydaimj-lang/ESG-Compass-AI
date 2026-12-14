# ESG Compass v2 架构说明

企业博客限定采集（2026-12-14）：sources.json新增三个用户授权的分类RSS，keywords+30天+4篇入口预算，followArticleMetadata读取正文并保留RSS/原文日期；scope继续要求允许发布方、明确ESG议题与实质事项。补齐英文水管理及明确循环经济议题词，不修改评分规则。collect新增可选articleBodyExcludeSelector，Google正文移除订阅模块，未配置时行为与原版相同，8000字符预算保留。定向恢复脚本按固定输入/材料哈希复用评分、禁止为入选反复重评，通过原有toPublishedItem和isFeedEligible；结果见CORPORATE_BLOG_RECOVERY_2026-12-14。日常pipeline无需新任务即可采集三个入口，不启用Google全站或未验证Amazon地址。

KPMG一手采纳与引用过滤（2026-12-11）：复用primary-adoptions，独立原文改写与现行selection-score双次评分62/72后公开读模型采纳官方稿，媒体原始快照保持内部存档。采纳核对日及缓存日统一Asia/Shanghai，避免UTC跨日延迟。isEditorialReferenceUrl在上游提取、溯源合并、公开读模型与详情显示过滤预约工具域名；公开过滤不改写归档，普通域名通过过滤不代表相关性已核。报告注册表允许显式reviewed downloadHost支持已核发布方CDN（KPMG assets.kpmg.com），无配置仍要求同域，禁止推断任意CDN。未改采集信源启用状态或评分规则。

活动联动链路（2026-12-11）：knowledge-monitor扩展会议报告/实质成果线索识别，仍由collectKnowledgeReviewCandidates保留版本去重、待核状态和公开内容门槛；并非自动证明会议成果。knowledge-activities中的逐条来源核对继续作为公开收录依据。activityEventLinks以已核来源URL精确匹配通过isFeedEligible的内容，事件详情和活动页共用关联逻辑。daily-update在knowledge:updates后运行knowledge:activity-documents，并将唯一获准的activity-document-checks.json与publication一并发布；失败核验也发布以撤下失效报告，新闻仍可发布但全站更新标记不完整。请求期间无外部抓取；报告匿名GET、大小/签名/完整性/哈希及14日时效校验不变，未新增信源或放松门槛。

报告文件关联（2026-12-11）：data/research/report-documents.json 保存逐条核对的事件 ID、原文 URL/标题、报告标题、发布方域名、PDF 直链、发布页、语言、核对日期及定位。resolveReportDocuments 在既有公开门槛后验证精确关联、日期与 HTTPS 同发布方域名，只供事件详情服务端读取；请求期间不抓取、不代理 PDF、不新增依赖或修改公开 API。维护时核对发布页附件及 PDF 版本后方可新增/更新，失效时移除直链或更正为最新核对地址；无依据不得自动生成下载链接。

2026-12-11读取性能：createProgressReader按snapshot/contents身份及UTC复核日保留单代进展和政策关联；createPolicyContextResolver在一次解析内共享资格索引，createPolicyRelationLookup保留首个合格当前事件及原关联去重顺序。readDaily按report/contents/stories单代复用并structuredClone返回，受控内容写回显式失效一手替换。热点仅将“故事含精选代表候选”必需条件前置，逐请求时间衰减/48小时到期仍实时；无CDN TTL、资源配置或公开契约变更。验收/基线/回滚见PERFORMANCE_PHASE1_RELEASE.md。

2026-12-10知识专区展示措辞：KnowledgePolicyCard只调整共用标签与documentKind显示名，原始类型/状态/适用文本/来源核对契约不变；KnowledgeLibrary、Timeline、Activities、LearningCases、TopicBrowser、SystemLibrary、WorldMapSection及专区首页同步使用中性易懂的资料措辞。保留法规专属的现行/拟议/待适用标注及真实适用限制，不按议题名称猜测文件法律效力；保持原折叠、筛选、地图和时间线行为。

2026-12-10底稿续写实现：climate-workpaper-import.ts白名单解析≤1MiB的schema1/2/3，校验输入类型/长度、目录版本/来源、坐标/期限/风险，拒绝原型敏感键与未知版本；忽略外部结果及自查。climate-comparison.ts管理原始参考快照、共同口径检查和固定人民币万元单次条件差额；不调用气候模型，不映射跨机构路径。导出schema3/personal-research-3新增familyKey、generatedAt和comparison.reference，保留原字段，MD/CSV两稿原始依据及版本与JSON一致。两个按需组件承载导入预览/撤销及对照，主流程仍三步、纯内存、无新增后台或网络接口。

2026-12-10个人研究实现：climate-research.ts提供三行证据类别、来源/定位/可选资料日期、精确输入版本绑定的个人自查和可选停工算术；版本包括情景原文来源/版本/核对信息。climate-workpaper.ts输出schemaVersion=2、personal-research-2，状态恒为draft_unreviewed。条件测算仅复用calculateOperations的单次贡献毛利减少与修复支出合计，不接教学默认值、概率损失或CLIMADA结果。ClimateWorkpaper三步与按需展开保持，内存态、离开提醒、三格式导出，无新增接口/账号/自动保存。修改相关输入后自查状态重新派生；研究情景保留旧稿，明确采用当前设置后更新。

2026-12-10整改：KnowledgeTopicBrowser移除第二sticky导航；regulations仅对气候recent-updates增加标题主题门禁，保留一般lookup及首页；knowledge-policy支持registeredOn/additionalZoneRegisteredOn，复用旧核对记录不回填历史覆盖；气候资料用现有UI。knowledge-monitor保留supersededBy与有限复核，目标只匹配具体标识。collect支持显式上限2的listing网络重试及卡片title日期，HTTP错误不重试。source-checks按配置指纹、较新时间和7日门禁补充健康报告，原管线状态单列；不接管新评分或模型。见REMEDIATION_RELEASE_2026-12-10.md。

2026-12-10 日报编排：lib/pipeline/daily.ts增加上海日期/未来时间过滤、同URL和SAME_OCCURRENCE≥0.92并集去重、3重点/12件上限、统一热点门禁；SAME_STORY不吞并阶段。readDaily经sanitizeDailyReport重验全部引用，只保留原期已引用且当前合格的材料，不引入新成员；dailyReadingSections在页面剔除已显示重点，保留API sections完整清单。仅沿用现有导读及精选理由，增加可选editionVersion/lead/recommendReason/eventId，无模型或外站运行时依赖。脚本scripts/evaluation/audit-product-execution.ts从解析器输出真实资料/分组/案例及待核数量，区分本地工作区与线上基线，不作为新法律扫描。技术边界见DAILY_EDITION_PLAN.md与PRODUCT_EXECUTION_AUDIT_2026-12-10.md。本批本地验证，未部署。

2026-12-07 readStoredContents读取原始contents，readPublishedContents在其上派生primary-adoption视图；pipeline/backfill/fix-summaries/trace的写流程只读stored，防止派生正文在再采集时过滤掉原发现ID。回归验证归档与公开视图同时存在且读取不改归档。

2026-12-07正文留存：buildMaterial传递item.body；acquireMaterials调用retainOriginalBody，以ID/URL/title/publishedAt精确一致及新body为空保护原文，避免短RSS覆盖补证正文。新正文优先，身份变化不继承；回归覆盖上述边界。

2026-11-29 TRON可持续贸易：eu-trade-sustainable复用RSS适配器、明确产品关键词和60日窗口，避免SAF子串误匹配SAFE保障措施案号。AD768原始RSS时间2026-11-26T23:00Z对应11月27日；中文补充核对EUR-Lex 52026XC06262，不改评分/精选。check-sustainable-trade.ts校验真实采集，enrich-saf-notice.ts补中文及公告链接；不自动推断政策关系/后续进展。日常pipeline自动采集该启用来源，仅覆盖feed中的新立案。

2026-11-28 第三批：lib/discovery/shadow.ts与discovery:shadow实现仅内部手动试采，固定RSS地址、禁止跳转、20秒/2MB响应限制、429/503熔断、失败隔离、语言轮询及精确索引URL去重。source署名用RSS自定义数组保留属性，标题与片段去掉署名后再做规则初筛，所有候选为discovery_only且未评分/未核验。结果在部署排除的data/evaluation内，不能写publication。scripts/climate/check-climada-readiness.mjs只检查本机解释器、官方固定版本与源文件哈希；无安装、数据下载、引擎执行或接口变更。环境配方不等于已解算锁，见 [CLIMADA计划](CLIMADA_PROOF_OF_LIFE_PLAN.md)。

2026-11-28 第二批实现：evaluation/supplement.ts基于有定位的真实源清单生成独立候选版本，保留原集与review，做开发/留出别名重叠拦截；无pipeline的新材料在快照重放中明确不可用。lib/discovery/task-plan.ts校验仅预览的disabled任务，限制提供商、时间/数量/字段并输出固定Google RSS URL，不接生产采集或调度。roundup-policy.ts以窄模式识别monthly/quarterly news summary及中文对应汇总，预筛与公共资格共同生效，不排除普通年度/周期研究报告。评测与预标注另存规则哈希；所有新数据仍在部署追踪已排除的data/evaluation内。

评测隔离补充：next.config.ts对所有路由显式排除data/evaluation和scripts/evaluation的部署文件追踪。既有微信模块动态文件访问会追踪工作目录，因此仅“不在public目录”不足以避免评测材料随服务端产物打包；验收需检查实际nft清单不含评测路径。此排除不改变publication和气候快照的读取。

M0预标注层：lib/evaluation/preannotate.ts仅用冻结正文、摘要和既有降噪规则生成draft，独立写preannotations，既不使用评分/精选字段作标签，也不改dataset.review。evaluation:preannotate不联网或调用模型，结果不属于PredictionBundle或正式gold；盲输入与复核包继续隔离模型既有答案。

2026-11-28 M0离线评测实现：lib/evaluation/quality.ts定义version=1的冻结材料、review状态和预测契约，校验哈希、重复ID、已知事项/材料跨集合及专业标签证据字段。scripts/evaluation/prepare.ts按快照哈希抽样并保留既有标注，盲输入采用字段白名单；run.ts重放现行快照或比较指定预测，不调用模型，所有产物限于data/evaluation。未复核样本不作gold，缺预测计入分母，同故事只给same_story_unresolved。报告区分规则审计、专业指标和未评估发布门槛，不写publication或改变生产链。见 [操作说明](EVALUATION_RUNBOOK.md)。

2026-11-28 目标架构计划：[PRODUCT_IMPROVEMENT_PLAN.md](PRODUCT_IMPROVEMENT_PLAN.md) 第5节定义拟议内部评测、主题查询、证据、关系候选与气候运行清单。继续现有 Next.js 和发布快照分层，按 M0–M4 逐批实现；新增 schema 与接口目前尚未实施，不预设数据库、微服务或向量库迁移。

## 1. 参考边界

2026-11-26 稳定性与评分边界：`lib/pipeline/eu-request.ts` 对单查询实施最多三次请求及 300/600ms 间隔，4xx（429 除外）和结构不符立即失败。欧盟 collector 按原查询词收集，部分失败通过回调传入 sourceRuns.warning 和 status.warnings，不丢弃成功查询，不修改原有 IP 文种与 ESG 过滤。

`score-validation.ts` 只接受 0–100 整数，不强制类型转换或截断越界值。`scoreMaterialWithLlm` 两次评分任一失败则返回 method=unavailable 的零分记录；发布 metadata 增加可选 scoreStatus，待评分仍保存在内部快照以便重试，但由 isFeedEligible 统一阻止公开。快照复用保留不可用状态，增量处理将其视为待重试。精选判断锁定 75/45 下限并排除 unavailable；公开入口另拒绝非整数和越界分数。snapshot/live 模式只复用历史评分，新材料标记 unavailable；管理入口也不能通过非 LLM 模式生成替代分数。历史无 scoreStatus 字段的已发布记录保持兼容，不能据此推定其评分方法。

v2 借鉴 AIHOT 的分层方式，不复制其品牌、视觉和 AI 行业 Prompt。可复用的模式包括：

- 采集、预筛、评分、理解、聚簇、发布分层。
- 两类 Prompt 模板：变量和递归 include。
- 两次独立评分与双倍门槛。
- 材料身份和信源身份分离。
- 所有公开出口共享发布快照。
- 48 小时热度窗口、24 小时半衰期与独立参与方去重。
- 日报（daily report）的高亮、分节与跨来源故事分层。
- 首屏无闪烁的主题切换（`data-theme` + 内联引导脚本）。

第三方归属见 `THIRD_PARTY_NOTICES.md`。

## 2. 数据流

```text
source configs / snapshot
        |
        v
collect / normalize
        |
        v
prefilter (PASS | UNKNOWN | BLOCK)
        |
        +---- BLOCK --------------------+
        |                               |
        v                               |
dual scoring                            |
        |                               |
        v                               |
content understanding + structure       |
        |                               |
        v                               |
story clustering + heat                 |
        |                               |
        v                               |
publication bundle ---------------------+
        |
        +--> pages
        +--> ops API
        +--> controlled contents API
```

## 3. 身份规则

- 材料 `material.id` 标识一条抓取或快照记录。
- 信源 `sourceId` 标识产生材料的配置源。
- `StoryCluster.memberIds` 保存材料 ID。
- `StoryCluster.participants` 保存独立信源 ID。
- `HeatEvidence.sourceId` 保存真实信源 ID。

聚类和热度依赖这条边界。任何阶段都不得因为两者当前字符串相近而互换。

## 4. 发布契约

`lib/publication-store.ts` 是发布快照的统一读写层。

读取：

- `readPublishedContents()`
- `readStories()`
- `readHotspots()`
- `readDaily()`
- `readPipelineStatus()`

写入：

- `writePublicationBundle()`
- `writePublishedContents()`
- `writeDaily()`

旧 `data/contents.json` 只允许流水线快照适配器读取一次，不属于运行时公开事实源。

## 5. Prompt 运行时

实现位于 `lib/pipeline/prompt.ts`。

模板规则：

- `{{variable}}` 由调用方传入。
- `{{> partial}}` 递归插入 `partial.md`。

失败规则：

- 变量不存在：抛错。
- include 文件不存在：抛错并包含文件路径。
- include 循环：抛错并打印循环链。

版本规则：

- 收集入口文件及全部递归 include。
- 按名称排序。
- 哈希每个文件的名称和内容。

## 6. 流水线入口

`scripts/pipeline/run.ts` 负责：

1. 选择 snapshot 或 live 输入。
2. 关联材料与信源配置。
3. 执行确定性的预筛、评分、理解和结构化适配器。
4. 用真实信源 ID 构造聚类与热度证据。
5. 收集 warning、sourceRuns 和 promptVersions。
6. 生成日报并写入完整发布快照。

实时采集支持 RSS、网页、浏览器渲染及若干专用 API 适配器。其它搜索和邮件适配器必须单独实现并通过 sourceRun 报告状态，不能伪造成功。

### 6.1 信源降级编排

`lib/pipeline/source-fallback.ts` 将 `data/sources.json` 中的有序 `fallbacks` 转成独立运行配置，`scripts/pipeline/run.ts` 统一调度主通道与备用通道：

1. 主通道缺少环境变量时，若存在无需该凭据的备用通道，直接尝试备用通道。
2. 主通道抛错时按配置顺序尝试备用通道。
3. 主通道返回空集合时，仅在 `fallbackOnEmpty=true` 时降级，避免把正常的“近期无更新”误判为故障。
4. 备用材料沿用原信源 `sourceId`、名称和源地址，保持聚簇与热度的信源身份稳定；状态中的 `channel` 记录实际采集通道。
5. 成功降级写入 `fallbackUsed=true` 和原因；未成功则保留主通道状态及各备用通道的失败原因。

该机制不替代必要凭据：没有备用通道的 IMAP 邮件源仍应透明跳过，等待运营侧配置凭据。

### 6.2 企业事件最小实现

企业事件增强不引入新的前台模块或数据实体，复用现有 `ContentItem`、`StructuredFact`、故事聚簇和发布快照：

1. `data/sources.json` 保存已验证的企业行动与执法信源；官方 RSS/Atom 优先，并用 `keywords` 在采集端限制噪声。
2. `lib/pipeline/prefilter.ts` 通过 `STRONG_ESG_TERMS` 识别循环经济、水资源、污染、职业安全和极端天气等实质事件。
3. `lib/pipeline/classify.ts` 将企业行动与对具体企业的处罚、起诉、停工等统一归为“行业”，同时保留普遍适用监管规则的“政策”分类。
4. `prompts/content-understanding.md` 与 `prompts/selection-score.md` 要求保留企业主体、动作、规模和证据阶段，但不新增企业档案字段。
5. 聚簇、双评分和精选推荐理由沿用现有逻辑；`isFeedEligible` 额外确保中文标题与 20–300 字中文摘要后才公开。
6. `scripts/backfill-zh.ts` 将空缺或实际仍为英文的 `titleZh` / `summaryZh` 进入翻译队列；LLM 不可用时会显式进入公开翻译接口回退。

`lib/roundup-policy.ts` 定义周期性多事件汇编的统一标题识别规则。采集预筛在评分和聚簇前将其 `BLOCK`，公开层 `isFeedEligible` 再次拦截历史或异常漏网内容；内容运营选题默认复用同一规则。该规则只排除汇编，不排除报道单一新增事实的二手来源。

首个扩展信源为英国环境署官方 Atom，仅保留起诉、罚款、定罪、非法污染、环境整改承诺和许可暂停/撤销等明确执法事件。

## 7. 前台模块

- **日夜间主题**：`components/ThemeToggle.tsx` 提供浅色 / 跟随系统 / 深色三档；`app/layout.tsx` 注入内联脚本在首帧前写入 `data-theme`，`globals.css` 以 CSS 变量覆盖深色值。
- **当前热点**：首页顶部渲染 `readHotspots()` 的 48 小时热点条；热度逻辑在 `lib/pipeline/heat.ts`，跨来源故事由 `lib/pipeline/cluster.ts` 产出。少于两个独立参与方时显示空状态而非伪造热点。
- **日报总结**：`lib/pipeline/daily.ts` 从最新发布日的内容与多来源故事生成日报，写入 `data/publication/daily.json`，由 `/daily` 页面读取展示（高亮、分节、跨来源故事）。

## 8. 测试策略

- `tests/prompt.test.ts`：变量、include、循环、缺失文件、版本哈希。
- `tests/score.test.ts`：向下取整、双评分门槛、SIGNAL 排除。
- `tests/cluster.test.ts`：材料 ID、信源 ID、关系阈值。
- `tests/heat.test.ts`：窗口、独立信源、编辑信源门槛。
- `tests/publication-store.test.ts`：发布快照写入和旧文件隔离。
- `tests/enterprise-events.test.ts`：企业行动、企业执法事件、普遍适用政策和无关企业新闻的预筛与分类回归。

## 9. 气候风险实验室技术方案

2026-11-18实施基线：[CLIMATE_LAB_TECHNICAL_PLAN.md](CLIMATE_LAB_TECHNICAL_PLAN.md)。阶段A已用独立纯计算层取代统一乘数/价值指数，支持IPCC、IEA和NGFS目录切换；B/C数据接入和监控未完成。下列9.1—9.6为历史原型设计记录，与新方案冲突处以新方案为准，不能作为当前已交付能力说明。

情景来源由lib/climate-lab-model.ts逐条维护：officialQuote、quoteTranslation、sourceUrl、sourceTitle、sourceSection、application、verifiedAt。中文description为编辑释义，不是官方中文原文。组件默认只显示释义；原文和适用说明用路径key控制的原生details按需展开。逐源限制短引总量，源信息与机构版本共同更新；核对日期不表示自动监控时间。

阶段B增量：scripts/climate/collect-heat.ts离线按四并发读取NASA THREDDS点位CSV，逐日校验日期、单位、有效值和网格，保存data/climate/evidence及清单，全部成功后原子替换heat-snapshot.json。lib/climate-heat.ts负责严格计数和同网格时间窗比较。GET /api/v1/public/climate-risk只读本地快照，无外部请求、坐标外传或自动下载。components/ClimateHeatPanel.tsx处理加载、可用、缺覆盖和服务失败，旧请求用AbortController取消。复用公共API的CORS与限流。原始证据仅供离线复算，不进入客户端包；独立verify脚本检查哈希和用K>308.15复算日数。当前只覆盖两网格、三SSP、一个未来窗口、一个模型成员。

阶段B实际验收状态补充：上述两网格/三SSP为采集目标，当前仅上海ssp126/ssp245两条完整窗口；81份原始证据已保留。NASA503后启用熔断，不再等待所有目标完成才保留有效成果，而是按完整40年组合原子发布并保留历史组合。collection-status.json记录部分覆盖；verify --require-full保留完整阶段验收门槛。next.config.ts显式携带派生JSON，排除原始CSV；不将部分预览宣称为完整接入。

### 9.1 当前原型

2026-11-18案例增量：`sortClimateRiskCases`接受null风险表示全库，仍执行滚动五年及未来排除；默认全风险，支持当前风险及类型、排序筛选，客户端每次展示6条。风险枚举新增storm，避免龙卷风/强风误标降雨或海平面上升。人工库19条；新增记录保存sourceLocator/verifiedAt，datePrecision控制显示精度。月份/年度日期用于归一化排序，不表达具体灾害日。此静态索引不是已上线的自动采集管线。

持续研究采用对话自动化`esg-compass-3`每周三10:00检索，优先企业/监管申报及公开CDP；核验后修订原事件，不自动推送部署、不自动启用新信源。该任务依赖本地Codex调度环境。

后续披露底稿设计见[研究与披露方案](CLIMATE_MARKET_AND_DISCLOSURE_REVIEW.md)及技术方案阶段D，尚未实现。`reportContext/assessment/scenarioRuns/inputs/results/evidence/review`形成独立版本化契约；计算函数确定性运行，AI仅组织有证据的内容。首期本地导出Markdown/CSV/JSON，企业资料不写公开API或日志。修改输入使旧复核失效，按标准版本记录条款缺口，不以完整性分数代替合规判断。

跨市场研究索引位于`data/research/climate-disclosure-benchmarks.json`，每条标明section-read / selected-pdf-pages / indexed-excerpt，保留来源、定位、版本年度、局限及可用时的文件哈希。它是只读研究材料，不进入公开事件API/资讯时间线。后续底稿按[实施规格](CLIMATE_DISCLOSURE_WORKPAPER_SPEC.md)增加metricKind、effectStatus、affectedParty、periodBasis、denominator、managementCase、costBoundary及changeRecord；导出器与计算层先确定性实现，LLM为可选文字整理，不能自行补造输入。首期不接预期损失或估值模型。

`components/ClimateRiskLab.tsx` 作为独立路由 `/climate-lab` 的客户端解释层，使用一个虚拟项目、坐标/地图点选、分析半径、五类风险和静态示意系数验证交互。来源基准、用户压力测试偏移和资产参数分层维护；客户端公开危险度与经营冲击公式，但不把示意计算包装成事实 API 或科学模型。物理风险与转型风险分别维护 SSP 和 NGFS 情景状态，避免错误映射。

界面核心问题标题固定为“气候风险如何进入财务报表？”。“虚拟项目”属于输入状态与模型边界，不进入问题标题，避免将工具形态误表达为用户目标。

`lib/climate-risk-cases.ts` 保存原型阶段经人工核验的一手企业案例，字段包含事件日、风险标签、量化影响、影响等级、相关性和证据标签。该文件是过渡样本，不代替后续滚动五年采集管线。

`components/HomeClient.tsx` 在内容类型筛选栏最右侧提供烧瓶标识和“进入实验室”入口，指向 `/climate-lab`，不渲染独立 Banner。知识专区保持纯监管指南列表；`/zones/climate-risk` 保留原有世界地图、监管里程碑与法规内容。旧路由 `/zones/climate-lab` 通过 Next.js `redirect()` 兼容跳转。

### 9.2 生产数据架构

```text
NASA / IPCC / WRI / NGFS adapters
                 |
                 v
source manifest + license gate
                 |
                 v
normalize variables / scenario / units / grid
                 |
                 v
precompute point & regional statistics
                 |
                 v
versioned scenario cube + provenance
                 |
          +------+------+
          |             |
          v             v
lightweight JSON    vector/raster tiles
          |             |
          +------+------+
                 v
ClimateRiskLab + explainable factor engine
                 ^
                 |
company filings / official releases / regulators
                 |
five-year case collector -> evidence gate -> case index
```

生产适配器优先级：

1. NASA POWER Projection API 或 NEX-GDDP-CMIP6：温度、降水及极端指标的点位/网格投影。
2. NASA/IPCC AR6 海平面工具：区域相对海平面投影。
3. WRI Aqueduct：水压力、洪水及相关开放指标，遵守 CC BY 4.0 归属要求。
4. NGFS Phase V：碳价、能源、宏观金融和转型路径。接入时显示版本及已知数据质量说明。
5. IEA：首期只引用可公开的情景叙事；取得适当许可后才能接入或再分发数据。

### 9.3 标准化情景立方体

服务端统一写入以下字段：

- `locationId`、经纬度或区域编码。
- `riskType`、`variable`、`unit` 和统计口径。
- `baselineStart`、`baselineEnd`、`horizonStart`、`horizonEnd`。
- `scenarioFamily`（`SSP` 或 `NGFS`）与 `scenarioId`。
- `p10`、`median`、`p90`；不适用时记录原始统计量。
- `source`、`dataset`、`version`、`spatialResolution`、`generatedAt` 和许可标识。

情景族是强约束：物理变量只接受 SSP/对应气候模型情景，转型变量只接受 NGFS 等经济转型情景。若未来需要跨情景组合，应通过显式的 `scenarioBundle` 配置并记录依据，不能按名称或温升自动拼接。

### 9.4 计算、缓存与接口

- 原始 NetCDF/GeoTIFF 只在离线任务中处理，浏览器不直接下载。
- 点位请求按约 25 公里栅格返回时必须标注“非厂界测量”；区域聚合保留面积加权方法。
- 客户端只提交点位、分析半径和显式假设；来源基准数据不可被用户输入覆盖。压力测试偏移必须单独存储并可一键恢复。
- 缓存键至少包含数据集版本、变量、情景、时间窗、统计量和空间索引。
- 首期接口建议为 `GET /api/v1/public/climate-risk?locationId=&riskType=&scenario=&horizon=`，返回指标、区间、来源和用途声明。
- 计算层按 `hazardIndex = scenario × horizon × stressOffset` 和 `operatingImpact = hazardIndex × exposure × vulnerability × (1 - protection)` 输出中间值；参数名称、单位、默认值、版本和公式必须随结果返回。
- 企业案例采用独立滚动五年索引，采集优先级为公司年报/公告、证券监管申报、执法机构材料，再补充可回溯的一手公共材料。案例不得仅凭关键词自动公开。
- 案例索引至少包含 `occurredAt`、`companyId`、`riskTypes`、`impactAmount`、`impactCurrency`、`impactMetric`、`impactLevel`、`relevanceScore`、`evidenceType`、`attributionStatus` 和 `sourceUrl`。
- 默认排序依次使用风险相关性、影响等级、事件时间；“影响排序”使用编辑分档和相对重要性，禁止未统一口径的跨币种名义金额直接比较。
- `attributionStatus` 区分 `hazard-impact`、`climate-consistent` 和 `attributed`；只有权威归因研究支持时才能使用 `attributed`。
- 价值敏感性使用可解释参数桥接；默认只输出指数或区间，不输出货币损失。用户提供经授权的财务参数后，才可在后续受控模块中计算敏感性。

### 9.5 交付阶段

1. **透明交互原型（已完成）**：验证虚拟点位、可调假设、公开公式、响应式布局、风险传导和两套情景切换。
2. **滚动五年案例库**：把人工样本迁入采集、证据核验、影响分档、归因标记和版本化索引。
3. **真实点位数据**：接入一项物理数据源和 NGFS 转型数据，完成版本、缓存、区间及溯源。
4. **资产位置输入**：支持单点搜索；只有空间方法和许可验证后才接受少量 GeoJSON，不建设企业档案或资产组合管理。
5. **财务敏感性**：引入行业/资产类型参数与会计影响规则，保留人工确认和审计轨迹。
6. **规模化 GIS**：只有在真实使用和性能指标验证后，才评估厂界绘制、矢量瓦片、多资产组合和批量分析。

### 9.6 风险控制

- 科学风险：展示模型集合与区间，禁止确定性语言。
- 方法学风险：物理与转型情景分离；跨模型组合需显式版本化。
- 归因风险：灾害事件、企业影响和气候变化归因分层记录，禁止由事件影响反推气候归因。
- 许可风险：源清单配置许可与再分发权限，构建阶段阻止未授权数据发布。
- 会计风险：所有输出定位为影响解释和敏感性，不形成估值、审计或减值结论。
- 产品复杂度：实验室使用首页子栏目入口与独立页面，不进入顶级导航，不增加独立工作台、企业档案或预警中心。

## 10. 事项进展（2026-11-19）

新增可选人工维护快照 `data/publication/event-progress.json`（version 1），以稳定事项 id、明确 zoneIds 及 contentId 关联阶段、变化、自查问题和实际事件日期。原新闻正文、来源、报道日期仍从 contents.json 解析；不复制正文，不修改新闻标题或日期，不依据 storyId/sourceRefs 自动生成节点。

`publication-store.readEventProgress` 使用现有文件缓存并以 unknown 返回；`event-progress.resolveProgress` 执行结构、日期、公开资格、重复和事项冲突过滤；`event-progress-store` 提供事件与专区共用查询。缺失快照或未知版本不显示模块。常规 publication bundle 不覆盖此文件。

事件详情服务端读取事项，`EventProgress` 以原生 details 实现最近三条及展开更早节点，单节点仅显示摘要与证据；相关报道与热度趋势折叠，不显示同议题法规推荐。详情及页面元数据执行 isFeedEligible。专区服务端读取显式 zoneIds 关联，默认五项，链接最新有效节点的详情锚点。首页组件、排序、collapseByStory 和采集评分均不调整，公开 API 契约保持不变。

初始两个事项各一条记录，不声称完整历史或实时法律状态；10.2 的官方原文核验仅对应所关联文档及其时点。进展结构、编辑维护规则、验收和后续边界见 `EVENT_PROGRESS_TECHNICAL_PLAN.md`。

### 10.1 移除事件泛法规关联

删除 `getRegulationsForEvent` 及详情渲染调用，避免将专区关键词候选误作事件直接关联；`getRegulationsForZone` 继续仅供知识专区主题聚合。没有新增采集任务、数据契约或公开 API。产品地图同步去除事件法规推荐描述。未来如建立事件法规引用，需独立核验具体条款／适用义务及证据位置，不能重新以关键词或 storyId 回退填充；该能力本批未实现。

### 10.2 发布机构原文与解读

复用 `event-progress.json` version 1，在事项上增加可选 policy，存放经核验的发布机构具体文档与解读 contentId 关联，不新增数据库。`policy-context.ts` 负责运行时验证、来源 URL 去重及公开资格过滤，`resolveProgress` 只附加有效 policy；原事项无 policy 或校验失败时仍可显示进展。`getProgressForEvent` 可通过有效解读找到同一事项，歧义关联隐藏。`PolicySource` 在详情上方突出官方文档并保留新闻来源；`PolicyInsights` 在下方按三条渐进展示具体解读。sourceRefs 仍仅作候选补充，既有日期不用于推断官方发布时间。

`trace-upstream` 不再将新闻时间赋予新上游链接，URL 去重保留功能查询参数；`extractUpstreamLinks` 接纳 PDF 文档候选，不自动授予官方身份。未修改采集信源清单或公开 API。两项人工核验作为首批覆盖，原文自动版本检测与全量历史回填尚未实现。详细数据契约、证据定位与后续版本策略见 `POLICY_SOURCE_AND_INSIGHT_PLAN.md`。

### 10.3 统一执行边界

`prompts/source-evidence.md` 为共享信源边界，通过 rules-esg 被内容理解、评分和推荐理由引用；摘要重写、结构化、故事摘要和聚类模板也引用该规则，按原有 promptVersion 机制随内容变化更新版本。输出字段、评分权重和门槛不变。既有流水线的内容理解和事实抽取仍主要使用确定性实现，更新模板不等于已经用 LLM 替换这些环节。

`understandMaterial` 不再按 T1/T1_5 或学术分类授予 principal／observer；无作者关系证据的确定性回退统一使用 relayer。此保守值不重新分类旧新闻、不改变评分，也不能作为实际作者身份的最终认定。启发式事实、聚簇与 sourceRefs 均不能作为 policy 关联核验的依据。AGENTS 和产品定义同步规定全产品遵守证据与归属规则；本批不执行全量采集、溯源回填、历史评分重算或自动上线。

### 10.4 双向关联与可选进展（2026-11-20）

`policyRelationsForEvent` 独立解析事项快照中的可选 policy，继续执行文档核验与内容公开门槛，不要求 resolveProgress 成功。可选 policy.eventIds 明确政策事件成员；缺省时兼容既有 entries 的明确 contentId。解读按已审核 insights.contentId 反向找到所有明确政策，不因为关联多项政策而丢弃；已核验官方文档的精确 URL 也可定位对应原文记录，不使用关键词推断。关系按文档 URL 去重。

详情按关系显示政策／解读方向，相关解读排除当前 id；默认三条／三项政策，其余展开。按用户后续确认，政策页和解读页统一直接渲染有效 EventProgress，单节点也保留；取消解读页整体折叠与单节点隐藏分支，企业自查随同一进展组件展示，避免重复。专区事项入口统一使用 #event-progress，#policy-context 仍可定位官方文档区域。公开 API、新闻分类字段和评分不变，无需新增数据库或时间线。回归覆盖无进展双向关系、多政策、无证据不关联及自身去重。

## 11. 会议会务降噪（2026-11-20）

共享纯函数 `conference-policy.isProceduralConferenceNews` 仅对标题明确为会议出席、主持、日程或仪式性报道的材料执行判断，再检查句段内是否有具体 ESG 动作／机制或明确争议对象；仅预告将讨论的主题不作为成果。不是会议黑名单，也不按人物或国家判断。非明确会务标题继续普通处理，复杂语义判断仍需评分与审核。

`prefilterMaterial` 在宽泛 ESG 词匹配之前调用该规则（可使用正文）；`isFeedEligible` 基于实际展示的标题／摘要再次校验，防止旧分数及元数据绕过。候选已被排除时，首页、公开内容 API、知识专区查询、事件详情和新生成日报继续复用既有资格机制，不改原始发布记录或旧分数，也不在页面临时调用 LLM。原始日报快照仍由既有生成流程维护，本批不重写。

AI 预筛和评分规则同步区分“来源可信”与“事件有 ESG 注意力价值”，纯会务即使进入评分也不得高于 20；既有公开最低分门槛及精选门槛不变。回归覆盖中外出席预告、议程主题、泛泛讲话、数字噪声、具体绿色债券发行、机制发布、实质争议和普通法规。当前 2,223 条快照对比：资格从 538 到 534，折叠后快讯从 461 到 459，四条材料对应两组会务／纪念报道；绿色主权债券发行和 COP 登记册机制事件保留。该数量是本次快照审计，不是全量语义误判率。

## 12. 限定媒体信源与局部刷新

`SourceConfig.scope` 引用 `source-scope.ts` 的 `esg-substantive-v1` profile，强制批准的文章域名、可解析日期和 ESG 议题＋事件／分析依据的合取判断，可附标题／URL 排除规则，APEC 启用标题级议题要求。主流水线在实时采集结果与既有材料处理入口分别校验，所有适配器一致；fallback 不能覆盖父源更严格的 scope。范围外材料不进入评分。既有无 scope 信源行为不变，不能以本次接入宣称全部历史来源已完成收敛。

`articleDateSelector` 仅在通用元数据没有日期时读取具体正文日期；APEC 使用明确日期元素。限定 RSS 缺少原发布日期时保留空值并被范围校验拒绝，不补当前时间。单源检查显示原始／范围内数量；来源可读但范围内为零属于正常空批，不谎称抓取故障或强行入库。

`--source-ids` 限定 live/llm 本次联网来源，校验 id 已启用，旧快照仍完整参与合并，非目标既有内容沿用评分；状态显式记录局部命令与警告。新／变更材料继续原有评分和去重。此参数不增加定时任务或公开 API。新媒体具体配置、验证证据、Reuters 待接入状态与更新流程见 `MEDIA_SOURCE_SCOPE_PLAN.md`。

## 2026-11-28 Google News 检索通道

七个来源保留原配置 ID，主 URL/type 改为 Google News RSS，无 SOGOU_COOKIE 依赖，不自动回退到搜狗。名称追加检索标识，历史名称通过既有归一化匹配兼容；历史来源与文章日期不改写。国际四通道使用 en-US/US:en，国内三通道保留 zh-CN/CN:zh-Hans。sourceTierFor 对 news.google.com 固定 T2，不因 RSS 格式升级可信等级；Google URL 只表示发现链接，不证明发布机构身份。collectRssSource 对 Google 默认截取 20 条、硬上限 50，其他 RSS 不变；范围规则要求标题有 ESG 主题且材料有事件或分析证据。补充 due diligence、case study/案例作为证据表达，仍必须同时满足 ESG 主题。真实采集复测只验证发现通道，不等于入库或上线。

## 分阶段改进技术设计（2026-11-28，待实现）

M0评测产物与正式发布数据分离；开发/留出按事项拆分，待复核标签不作gold。双分、材料/提示词哈希、模型版本和错误原因写内部审计，不记录密钥或要求内部思维。

M1版本化DiscoveryTask在现有collect/source-scope周边接入，检索结果先成EvidenceRecord候选，补发布者、主体、日期及证据位置再走完整筛选链。影子运行不写正式快照，任务配置不得降低门槛。搜索页与域名限制不证明官方身份。

M2在structure/cluster层区分文档、事实与持续事项，维护RelationCandidate的proposed/confirmed/rejected/conflict状态及修订。只有confirmed关系投影至现有event-progress/policy-context；人工关系不可自动覆盖。既有ID、原始日期不批量改写，缺字段保留未知；先比较候选，再逐项更新关联，不全量重聚历史库。

M3继续复用详情和专区解析器，必要时实施精简列表与分页；筛选、URL状态、日期含义及所有公共出口的同一资格必须回归。M4离线运行固定版本CLIMADA，产物包含数据许可、输入哈希、影响函数、频率定义、情景及覆盖；浏览器只读已验收快照，不加载完整计算环境。

[完整计划](PRODUCT_IMPROVEMENT_PLAN.md)第5–7节规定拟议字段、工作定位、首批任务及回退。新增字段保持兼容、版本迁移显式；每批以独立开关或影子产物验证，故障沿用最近有效快照。本次没有修改运行契约或部署结构。

### 2026-11-28：事实提取兼容修正与研究隔离

StructuredFact新增可选extractionStatus、sourceAttribution、materialId、evidenceLocator；旧快照仍可读。structureMaterial默认unverified且subject/action/object为空、occurredAt=null，发布者单存。可选ReviewedFactEvidence需正文包含原片段、各字段在片段中、同源文章链接、定位及复核署名；索引链接不充当原文。发生日期需为有效日历日、片段明确出现且不晚于发布时间；否则整个证据输入不采纳。source_supported不升级到已确认关系/正式文件/专业gold。未核实factKey以材料ID隔离，避免空字段合并；聚类继续沿用原有文本逻辑，评分与公开资格不变。

.local-tools隔离安装工具/环境/缓存，并从Git、TypeScript和Next文件追踪排除。评测材料和标签默认Git忽略，仅检索草案及公开来源清单允许共享；现有部署追踪继续排除evaluation。CLIMADA环境与Next.js分离，运行清单与离线结果后续独立校验，不由浏览器执行Python。
证据支持事实同时持久保存原文URL、原片段及复核署名（evidenceSourceUrl/evidenceQuote/evidenceReviewer），保证后续可回查，不能只留下支持状态。
sourceAttribution记录现有来源署名/采集通道标签，不自动认证原始出版者；特别是Google检索配置名称不等于命中报道的媒体身份。发布者身份未知时不从机构查询词补齐。

CLIMADA6.2.0基准由独立Python3.12运行，固定259包win-64显式锁；run-benchmark.ps1仅临时修改进程PATH，benchmark.py先在本地输出目录配置CLIMADA数据路径再导入。包内HDF5与脚本记录SHA256，独立公式插值核对输出。结果只写.local-tools，annualExpectedLoss=null，无网页/API连接，不将本地计算依赖打入Next构建。

### 2026-11-29：企业证据侧表与渐进披露
company-evidence.ts解析data/research/company-event-evidence.json，显式contentId+材料SHA256绑定；只对isFeedEligible内容展示。校验日期、角色、具体HTTPS地址、定位/摘录、单一匹配和完整学习提示，失败隐藏，不按主题/公司名/簇猜关系。CompanyEvidence为服务端详情组件，CompanyLearning使用原生details并供客户端实验室案例复用；链接与展开控件平级。替换已核对事件的旧ImpactCard，避免重复模板；不影响政策双向关联及进展。climate-risk-cases新增quarter精度和可选learning，6项历史扩充独立存放；不修改新闻快照或模型计算。evidence:company-check为离线完整性检查，审计写evaluation并保持部署排除。具体契约与边界见COMPANY_EVENT_EVIDENCE_PLAN.md。

### 2026-11-29：限定源补采及可回放上下文
SourceConfig.articleBodySelector与RSS.followArticleMetadata显式启用正文补读；保留RSS原标题和明确日期，正文失败不回退伪成功。原文body用于本轮评分，快照content.body保留最多280字符原文主题上下文用于范围回放，非全文存档/官方身份凭证。摘要最多700字符；PubDate忽略大小写，无时区时间只归一化日历日。网页keywords在条数预算前筛选，RSS显式limit限制最多50。SourceScope补充具体治理、净零、天气工具词，仍需允许域名+ESG主题+实质依据；conference-policy保留安全立法实质行为。局部source-ids仅评分本批来源，翻译/摘要修复共用item-scope精确限制IDs，默认为原流程。上游审计分发通道仅产sourceRefs候选。验证与独立专业审查不混用，详见WEEKLY_REFERENCE_COVERAGE_AUDIT.md。

### 2026-11-30：文章日期归属
collect.ts的boundDate仅在容器内唯一匹配文章URL时读日期；通用回退最多查四层单文父容器，遇多文停止。显式item选择器同样防宽容器污染。enrichArticleMetadata以最终刊发时间同步RawMaterial.id/content.id，防列表时间变化漂移。evidence:article-dates输出带快照hash的离线候选，无发布写入，不把URL相同或多日期判为新阶段。旧ID迁移需另行证据与引用兼容，详见ARTICLE_DATE_INTEGRITY_PLAN.md。

### 2026-11-30：本地定性底稿契约
lib/climate-workpaper.ts提供schemaVersion1/templateVersion qualitative-1的确定性生成及Markdown/CSV/JSON序列化；固定draft_unreviewed/qualitative_only，企业文本归属user_supplied_unverified，行关联企业证据ID和scenario-1原文来源。未知为待补充，无量化输入接口。ClimateWorkpaper内存维护三步状态、起始情景快照及企业输入；外部情景/风险/坐标变化不静默重绑，需显式采用。无企业写API、日志或持久化，离开触发浏览器未保存提示。下载CSV防公式前缀与引号注入；页面按文本呈现输入。结构化证据核验、对照情景和正式复核版本后续另做，CLIMADA仍独立离线。

### 2026-11-30：知识证据侧表与全球地图
knowledge-policy.ts解析data/knowledge-policy-evidence.json，校验具体HTTPS文档、人工填写发布者/承载域、版本、定位及核对日期；URL条件不代替编辑阅读。current/proposed/guidance独立，不从主题词或日期推断阶段。超过60天核对快照保留待复核入口，隐藏当前摘要并移出趋势依据，此门槛不是法规有效期。zones/[id]以上海日历日筛选近90天合格报道并按规范化URL/story去重；地图支持全部底图地区、键盘/选择框及欧盟共同框架与本地覆盖区分。旧Zone资料只留待复核链接。事件详情新增条件性解读锚点，无关联不渲染空容器。来源/评分/publication不变，详见KNOWLEDGE_GLOBAL_UPGRADE_PLAN.md。

### 2026-11-30：有界原文候选读取
primary-source-registry约束11组具体HTTPS发布目标/路径，不授予官方身份。primary-sources.ts仅候选去重与HTML读取：去重键/请求URL分开保留斜杠；15秒/2MB、禁止跳转、429/503熔断、正文/挑战页检查；保存指纹和280字符片段，无刊发日则null。evidence:primary-sources从sourceRefs和复用policyRelationsForEvent的明确关联补采，知识参考另标来源；默认无网络，报告写部署排除的evaluation，所有结果unverified/pending_review/not_scored，无发布写入。source:pilot复跑固定disabled地区配方，剔除栏目索引。knowledge-policy新增adopted_future/effectiveOn/applicationStartsOn，待适用节点到达只要求复核，不自动晋升法律阶段。详见PRIMARY_SOURCE_REVIEW_PLAN.md。

### 2026-12-01：显式议题引用与证据演进
KnowledgePolicy.additionalZoneIds提供人工明确的跨专区成员，保持单一ID/文档/版本；evolution逐节点验证同机构具体HTTPS、发生/核验时点、定位和受支持阶段，逆序展示，不从日期或话题生成。WorldMapSection按需展开。collect.ts支持单文标题:scope且拒多文容器；英文日期只清理开头，修复标题漏采。XRB单文配方保持disabled，正式源不变；source:assess-original最多2篇，仅显式--score调用既有双评分，预先校验版本，仅写evaluation且不启用来源。详见KNOWLEDGE_TOPIC_FOLLOWUP_PLAN.md。

### 2026-12-01：经批准的官方来源与局部发布
sources.json增加enabled的xrb-nz-climate（来源范围/单文提取/原文补读沿已核验配方），独立pilot仍disabled。正式llm source-ids运行只处理新原文，翻译/摘要修复限制本批ID。原管线会重建历史字段，发布使用生产HEAD基线的隔离结果，仅合并新材料/新事项和实际来源状态，旧内容/分数/事项、日报/热点/热度保持。合并报告记录oldMissing=0/oldChanged=0，不发布工作区其他改动。知识地区候选上限100，地图地区筛选先于12条截断，主列表仍12/6。详见KNOWLEDGE_TOPIC_FOLLOWUP_PLAN.md。


## 2026-12-02 阅读路径性能优化

`lib/home-feed.ts` 在服务端投影首页卡片和最小专区数据，排除正文、影响分析、抽取证据及提示词版本。保留搜索/质量门槛所需字段，精简前后行为对照测试。地图通过 `data/world-map-asset.json` 引用带内容哈希的同源 SVG sprite，几何不进入 hydration 数据或客户端 JS，指纹资源独立长期缓存；构建脚本、完整许可与来源随仓库保存。`esg-data` 按 publication-store 快照身份建立去重/ID 索引，文件替换即失效，返回数组不共享；专区索引在一次渲染内复用候选过滤、文本和排序。原生 loading/useLinkStatus 承担等待反馈，无自建路由或新的持久派生政策缓存。详细证据、测试及既有构建警告见 [性能复核](PERFORMANCE_REVIEW_2026-12-02.md)。

打包边界补充：outputFileTracingExcludes统一排除.env、Git元数据、文档/测试、微信运行态令牌和锁；必需头像仍纳入。微信状态路由的本地NFT依赖792→711，敏感配置依赖归零；上游动态文件追踪警告仍在，不能把排除生效等同于根因警告已消失。线上使用部署环境变量，本地配置读取行为保持。


## 2026-12-02 知识专区浏览与辖区隔离

`knowledge-browser.ts`集中地区选择与时间线派生，`WorldMapSection`维护共享筛选/视图，`KnowledgePolicyCard`复用适用范围与来源展开。保留指纹SVG缓存，避免重新打包几何；地图滚动缩放不阻塞页面滚动。world-regions采用明确别名、四个中国地区与独立编码；knowledge-policy拒绝辖区/编码矛盾及混合中国标签，统一大陆显示名，不重写原始新闻。evolution允许人工核对的amended；发布日期/同日同原文修订去重，不合并不同阶段，更不从生效日、报告期或报道日期构造节点。覆盖计数来自fresh参考资料，欧盟按共同制度计一个地区。上交所附件、台湾中文现行版本及FCA原文逐项核对，知识参考增加不改变采集信源或新闻评分。设计、证据定位、覆盖缺口及验证见 [本轮方案](KNOWLEDGE_BROWSER_UPGRADE_2026-12-02.md)。


## 2026-12-02 阅读文案与成本边界

ContentItem新增可选leadZh/detailSummaryZh/readingCopyBasis，reading-copy.ts负责显示选择、长度/文风、限定与材料变化失效。basis仅缓存标识，不证明事实；首页仅传仍匹配材料的独立导读，历史关键句直接复用现有摘要计算，不重复传每条相同前缀；详情与basis不进入首页。原summaryZh<=300兼容搜索、公开资格与旧API；正文不用于摘要替身。fix-summaries默认流程/提示词保持；新reading-copy模式须--reading-copy及最多4个已公开ID，单请求输出上限6000、不追试，未变文案复用，仅写目标3个字段，不改标题/旧摘要/推荐/评分/日报。原文获取、HTML排版本身不等于LLM翻译；AIHOT回执与分块恢复未移植。证据、试验token与局限见 [核对记录](READING_LAYERS_AND_AIHOT_REVIEW_2026-12-02.md)。


## 2026-12-02 旧知识链接退役

WorldMapSection移除documents聚合和LegacyMilestone遗留属性，服务端仅序列化地区name；旧regulations/documents保留研究源但不进入客户端。10项官方核对材料进入knowledge-policy-evidence.json，完整43 URL/57处去向存于data/research/legacy-knowledge-link-audit.json。resolveKnowledgeEvidence只允许全球+guidance+官方指引使用空countryIds，全球记录不得带国家ID；knowledgeRegionCount复用近期、非空国家范围去重，全球参考不影响国家着色或覆盖数。沿用60天复核、现行/草案隔离与精确日期时间线；不依据网站访问成功推定法规现行。详见[迁移核查](LEGACY_KNOWLEDGE_MIGRATION_2026-12-02.md)。


## 2026-12-02 知识页面渐进披露

ZoneDetailPage服务端保留近期报道门槛/日期过滤，移除向WorldMapSection重复传送的contentRegulations及相关客户端列表；事项href去锚点与报告事件href比对去重。近期动态先于趋势观察，native details承载补充说明、趋势依据和更多报道，无新增客户端状态。WorldMapSection沿用map/timeline两态及共享筛选，默认/每批3项；图例与单一浏览说明替换重复段落。KnowledgePolicyCard合并适用依据和演进，原文链接保持独立，状态和到期提示在折叠外，未截断摘要或修改事实。资料/来源/API契约、地图资产缓存、地区隔离、版本核对及新闻发布快照不变。

验收：隔离快照216项测试与生产构建通过；390px/1440px覆盖8个议题，验证原文入口、键盘展开依据、状态筛选、地图缩放/键盘、中国四地区隔离和真实演进日期，无页面异常或横向溢出。信息披露页样本默认可见文字由2929降至654字符（排除select/SVG和未展开details，约78%；不是全站统计）。界面机械检测无命中；无额外AI调用。


## 2026-12-03 中国展示分组与中文标注

world-regions区分regionDisplayName/countryLabel展示与normalizeRegion/validChinaJurisdiction证据适用。中国统一入口映射cn/hk/mo/tw，selectKnowledgePolicies仅对明确“中国”选择聚合四地有效记录，仍先校验地区与ID一致性。knowledgeRegionCount按展示分组去重，本次披露样本10降至8，资料仍11项。WorldMapSection用单一g交互组承载四个原有use图形，余项仍各一组：253个交互组、256个原始几何引用；共享填色、标题、焦点和点击，键盘在g之间移动。补齐go/ju及6个um岛屿中文标签，未知名称不再展示代码。底图SVG和缓存指纹未变，本次核对名称、分组、图形引用完整性和联动，不把通用底图宣称为已经审图的标准地图；不自行补画国界。适用边界与真实演进证据不变。


## 2026-12-03 地区阅读状态与解释证据

KnowledgeTopicBrowser持有唯一selected地区状态，WorldMapSection改为受控selected/onRegionChange；地图、下拉、资料及下方解读同步，地图/时间线切换不改变地区。原topic-trends锚点保留，移到地图与近期动态之间。服务端解析regionalInsights后只传有效记录，近期报道仍在服务端。knowledge-regional-insights.ts校验显式zoneIds、非未来有效复核日期、同地区证据与当议题fresh资料；所有evidenceIds均须存在且资料复核不得晚于解读复核。跨地区、过期或来源更新后未重核的解读隐藏。全球对比仅全球状态显示；无本地解读时只提示缺口及已有共同框架链接。countryIdForRegion统一地图与解读的国家映射。增加14条有界编辑说明，未自动获取或生成解读，不变更新闻评分/事件发布或法律状态。

验收：隔离快照221项测试、生产构建通过，390px/1440px验证澳洲/日本/中国/法国联动、官方原文、全球比较隐藏、共同框架边界、空态及跨议题隔离；无页面异常或溢出。近期动态标题明示全球范围，保持服务端报道列表。


## 2026-12-03 总览状态与知识维护链路

KnowledgeTopicBrowser由selected控制全球/地区两态；服务端近期动态通过ReactNode slot传入，只在全球挂载，导航同步隐藏，无孤立锚点。WorldMapSection全球显示全部资料/日期节点在max-height滚动容器，国家模式保留紧凑分页，回全球重置all。覆盖说明改为短明文，移除开发过程和时间线解释。knowledge-policy-evidence新增13项、更新新加坡分期/鉴证及6地解读、重写三条全球观察，保留提案/路线图/暂停执法边界。历史验收改用真实2026-12-01 fixture，当前测试与新基线分开。knowledge-monitor按公开门槛/关键词生成版本哈希待核队列，重复运行保留审阅状态，英文/中文原文变化形成新待办；reviewTargets只作线索。scripts/knowledge/inventory读取IFRS官方索引并保存导航缺口，不创建法律覆盖；失败保留已有文件。日更自动化追加核查步骤，新增本对话月度任务，未改pipeline、来源启用和新闻评分；知识变更单独测试提交发布。详见[维护规范](KNOWLEDGE_DISCLOSURE_MAINTENANCE.md)。


## 2026-12-03 官方配套解读与财政部依据

KnowledgePolicy增加可选officialReadings，含title/sourceUrl/issuerHost/reviewedOn/evidenceLocator。仅人工明确关联、同原发布机构host的精确HTTPS链接通过；拒绝首页、自链、重复、空定位、无效/晚于父文核查日期或超过60天的解读。解析覆盖原始字段以防未核链接透传。新字段不参与法律状态、主题归属、覆盖数及时间线推断；KnowledgePolicyCard仅在有效父文的原生details里显示配套官方解读。财政部6项依据及2份解读纳入，气候和生物多样性通过显式additionalZoneIds复用，中国解读及离线覆盖台账同步更新。


## 2026-12-04 知识专区交互架构

`KnowledgeTopicBrowser` 持有唯一地区选择状态。`ZoneDetailPage` 按地区分组计算动态，继续应用服务端资格、去重和日期逻辑，每组报道上限 12 条。中国统一入口聚合四地，单条保留实际地区标签。

`WorldMapSection`在地图视口绑定非被动的原生 wheel 监听。组合键滚轮以指针为缩放锚点，并取消该事件的默认行为。拖动超过 5 像素才捕获指针，以保留放大后的国家点选。

新增 `KnowledgeLibrary` 承接资料状态筛选、资料/时间线视图和每批六项的渐进披露。它复用 `selectKnowledgePolicies`、`knowledgeTimeline` 与 `KnowledgePolicyCard`，不复制证据或状态推断。移除全球资料固定高度内部滚动，页面回到单一文档流；双栏只在内容压力允许的 `xl` 端点启用，观察卡片和资料网格分别在宽屏展开。原有带内容哈希的 SVG sprite、政策数据契约、公开资格和来源管线不变。

资料库标题与操作区在宽屏并排，窄屏换行。资料状态选择框使用可见的原生 label。

近期动态通过 `recent-updates` 查询范围应用人工指定的纳入或排除，大于三条时使用与触发按钮锚定的原生 auto popover。区域选择在该面板内使用英国文章的专题归属，发布快照保留原始地区字段。浮层高度随视口约束，动效遵循 `prefers-reduced-motion`。

ESG 信披多观点沿用 `knowledge-policy-evidence.json` 的同议题、同辖区引用校验。新加坡和英国的信披观点独立记录，气候风险专区继续读取对应主题的原有解读。

`KnowledgeTimeline` 从已核对时间线节点派生可选年份和日期比例。默认用首末节点所在年份界定历年总览的范围。切换地区或资料状态时恢复历年视图。时间线展示所选范围内全部节点，来源与阶段沿用现有证据。共用章节标题使用已有主题色。

知识扫描的 `candidateZoneIds` 是线索分流字段，旧待审记录仍可读取。IFRS 辖区目录扫描同时生成各专区的资料数、历史节点数、最早节点和待核证据列表。正式引用继续经 `resolveKnowledgeEvidence` 校验，跨专区通过显式关系复用。

`ch-federal-council-esg` 随已启用信源参加每日扫描。瑞士联邦新闻服务德语 RSS 使用 `org-nr=1`，限制官方公告链接、实质 ESG 术语及每轮文章抓取量。`source:check` 可回放验证信源。联邦公告的事件日期记录在 `event-progress.json`，对应草案和咨文的官方入口记录在 `knowledge-policy-evidence.json`。

`knowledge:updates` 在采集快照中复用已启用且登记 `primaryReviewHosts` 的一手渠道。用信源名称和配置入口匹配采集记录，再校验 HTTPS 原文主机、既有信源范围、日期和主题。符合条件的记录可在待评分时进入知识待核队列，并标记 `discovery: "official_channel"`。待核官方线索优先排序，历史记录和审核状态可继续读取。该标记仅用于内部复核队列，新闻评分和公开资格仍由原有流程判定。


## 2026-12-07 国际披露参考与国家覆盖隔离

knowledge-policy-evidence新增GRI通用、IFRS S1、SASB三项全球记录；TNFD沿用原id/sourceUrl，显式additionalZoneIds加入信披并复核2026年版本。六项国际记录前置，KnowledgeLibrary保持默认六卡及原分页。全球记录countryIds为空、status=guidance，无地区几何覆盖与法定适用推断；精确发布日期不足时不创建时间线节点。IFRS S2补充2025排放修订的官方项目说明，2027适用不是发布时间。knowledge-monitor扩充国际机构关键词，仅进待复核队列，不改变feed评分。inventory新增globalReferences单列官方来源版本与核对日期，不转成地区覆盖。

## 2026-12-07 第一手信息采用

trace-upstream为ESG Today建立primary-source-queue，RSS不足时补抓文章，每轮最多8次、同文24小时重试间隔。primary-adoptions保存明确核验的独立原文内容，publication-store统一应用替换。adopt-primary验证启用源及官方主机、实时标题并独立双评分，保留原始媒体快照供内部追溯。

## 2026-12-08 文件体系与官方附件

新增knowledge-systems.json，按议题和实际辖区显式登记机构、阅读分层、policyIds及逐条核对关系。resolveKnowledgeSystems仅接受当议题新鲜依据、同一实际辖区、无重复指派且核查日期匹配的组；缺失/过期/跨辖区组不展示，原资料回落普通列表。关系须双方属于组且来源是被关联原文之一，附独立核查日期与定位；机构角色另用contextSource，避免把监管角色说明误放进某项标准的解读。

KnowledgePolicy增加attachments（title/sourceUrl/issuerHost/sourcePageUrl/reviewedOn/evidenceLocator）；显式核对官方附件目录，HTTPS地址与记录host严格匹配，sourcePageUrl须等于父文原文，拒绝无定位、未来、过期及重复附件。深交所官方静态文件域名单独记录，不凭同域推断法律关系。附件不新建政策、地区覆盖或时间线。服务端按asOf解析体系，经KnowledgeTopicBrowser传给KnowledgeLibrary；地区资料按原生details机构手风琴展示，状态筛选同步约束可见文件及关系。默认仅一个机构展开，无新请求或重型图谱依赖；全球及其他未配置地区保持原列表。

## 2026-12-08 机构展开态样式

KnowledgeSystemLibrary使用原生details的open样式与group-open标题色，形成统一内容容器；固定水平内边距减少开合时的横向跳动，展开态增加上下间距、1px边框及surface背景。移除父级divide-y以免与展开外框冲突。不新增状态、依赖、网络请求或资料关系；SSR与键盘原生展开行为保留。

## 2026-12-08 第14号指引附件补录

沿用attachments协议，将上交所原始目录列出的428e7f14e15e4b42ae71a5bb01647460.docx登记为已验证附件；实测原文和DOCX均HTTP 200且下载为有效DOCX，核对第3—5条和第20—23条。刷新父文及关联地区解读的复核日期，机构关系核查日期保持匹配；evidenceLocator改为可读条文定位。两种资料卡均渲染真实下载链接，不从说明文字或文件名猜测地址，不产生新发布节点。

## 2026-12-08 近期动态主题门槛与背景校正

matchesRecentUpdates对esg-disclosure采用标题的实质报告信号；通用通知标题允许已展示摘要补足主题，不用esgTopic、region、机构域名或笼统披露词认定相关。避免现金流/租赁准则等具体财务标题被发行机构的可持续准则介绍误救回，也区分一般分类标准与分类法报告/数字可持续分类法。仅作用recent-updates查询，保留原基础查询、已有编辑排除、其他议题、90天筛选与isFeedEligible。规则同样约束同源复制和未来新ID。

三条同一商务部原文记录同步纠正titleZh/summaryZh/leadZh/detailSummaryZh，重算readingCopyBasis，故事digest/latest同步；原文title、来源、日期、ID、评分与精选状态不变。2025背景通过明确标注的sourceRefs展示，不形成政策进展或独立新闻；研究定位存于disclosure-recent-scope-review-2026-12-08.json。

## 2026-12-09 热点统一资格与读取复核

lib/hotspots.ts 的 selectHotspots 同时用于管道发布和 publication-store 读取。实际文章URL用 tldts Public Suffix List 识别发布站点，搜索/社交/未解析记录不贡献关注；同站、规范URL、相同原标题或长正文通过连通分组保守去重，最早出版时间阻止重复导入刷新。仅公开合格、非SIGNAL、根节点或高置信SAME_OCCURRENCE参与；至少两组且含recommended/scorePass精选，复用现有48小时/24小时衰减。宽泛SAME_STORY及sourceRefs不提供关注证据。域名/同稿分组不是所有权、真实性或独立核实证明。

公开读取重新计算，旧hotspots快照不能绕过门槛；日报按自身generatedAt复核既有热点条目，保留其他栏目。新管道日报仅接收合格hotspots。新增可选hotspotRuleVersion/attentionReason字段；本轮趋势unknown、trendPct=null、badges空，首页及事件详情移除增长箭头及旧曲线并停止传热度历史。旧stories/heat-history留作历史内部数据，不作为新热点证据。完整边界见HOTSPOT_OPTIMIZATION_PLAN.md。

## 2026-12-09 首次采集时间与评分版本边界

ContentItem增加可选firstCollectedAt；管道接收真正新身份时记录本机观察时间，原ID/规范文章URL重抓沿用首次值，旧记录无值不补为今天。scoring-cohort.ts提供清单hash、ID/文章URL别名防回刷、政策范围、发布时间与首次接收双时间门槛、缺失/未来日期及未解析搜索地址待审、先前版本归属保留的纯函数。实际切换时须无在途抓取并冻结当时完整历史清单，今日计划不能作为切换清单。此函数尚不是active生产适配器；版本归属持久账本、阈值校准及回退验收须在实际接管前完成。旧生产模型、评分及历史内容保持原链路；影子基线与r8开发样本分开统计。

## 2026-12-09 议题通用体系导航与劳工人权证据

沿用knowledge-policy-evidence与knowledge-systems结构，劳工人权新增8个阅读组、6条明确原文支持关系；OECD2018通过additionalZoneIds复用。KnowledgeLibrary在全球选择时仅载全球组，并按shownIds匹配状态筛选；地区仍通过原规则映射，跨司法辖区关系不被推断。KnowledgeSystemLibrary保留原生单展开交互，未分组资料每次6条，移除信披专属导读在劳工页的误用；其他议题/时间线继续兼容。

覆盖台账逐导航区标partial_local_review/regional_reference_only/not_individually_scanned，记录官方索引原文核对及访问限制，不制造全量覆盖。趋势、地区解读按现有鲜度/证据门禁，国际倡议均guidance，欧盟产品禁令保留未来适用、瑞士NUFG保留proposed，不根据日期或相关标签转换法律状态。原新闻、分数、事件进展和sources.json均不修改。

劳工与供应链通过additionalZoneIds共享同一资料及同一原文；供应链仅复制阅读组的导航定义，不复制法规数据。国际、欧盟及德国分组继续经过原范围/新鲜度/关系门禁。knowledge-topic-coverage-2026-12-09.json区分本批扩展与仅盘点的议题，防止一次内容复用被统计为两次独立法律核对。

## 2026-12-09 供应链证据与用途导航

沿用KnowledgePolicy/KnowledgeSystem数据合同，未增加采集API或评分逻辑。供应链40项通过同一证据解析器和60天鲜度门禁；7个组包含5个全球用途组、德国与欧盟组。新增PSCI原则→审核、SAQ→SMETA、RPP→审核三条原文支持关系；不跨司法辖区推断层级。国际及商业工具均guidance，CSDDD修订保留adopted_future/2029-07-26，不随日期自动转现行。

KnowledgeSystemLibrary仅增加供应链专用阅读导语，复用单展开与分页。中文PDF附件绑定原发布页及经核对的发布方/CDN地址，继续执行现有类型、日期、来源校验。专门研究台账记录新增ID、版本、访问限制及暂缓资料；跨议题覆盖表同步40项/25全球/7组，劳工及信披资料不重塑。

2026-12-09：定时刷新仅在身份、原文日期及readingCopyBasis完全匹配时保留既有导语/详情与背景引用，内容变化仍失效；不复制历史分数。

## 2026-12-09 知识案例证据与行业渐进展开

新增knowledge-learning.json与resolveKnowledgeLearning：人工明确证据ID绑定同议题新鲜KnowledgePolicy；校验来源方法、必备边界、日期精度及未来日期、60天鲜度、去重和地区ID。来源链接与定位从已验证参考派生，标题/评分/相同主题不构成关系。无效或过期整条隐藏，其他议题没有已核对案例则不出现空模块。案例与新闻内容表、评分、事件进展完全独立，不制造当日事件。

ZoneDetailPage解析后传入KnowledgeTopicBrowser，selectKnowledgeLearning沿既有地区选择过滤，中国聚合四辖区ID；KnowledgeLearningCases以原生details展示行动/边界/来源，3条递增。KnowledgeSystemLibrary按案例systemIds仅在RBA行业工具、矿产组旁显示明确反制提醒；链主组以8个原生单展开行业分区复用KnowledgePolicyCard，不改变法规组的同司法辖区门禁。SICS原始分类链接单独展示，编辑归类无官方认证含义。

继续复用additionalZoneIds，补充资料/本地解读及分层阅读；跨地区法规与商业标准不因此形成法律层级。sourceDate为依据版本/发布精度，不冒充事件发生日。历史诉讼仅表述当时指控，不推定最终裁判；合作入口不推定收入或订单。新增合同主体/期限、争议原文、行业分组、过期失败关闭及界面验证，PRD和维护台账同步。

## 2026-12-09 两议题复用知识证据与导航

无新增引擎或API。知识证据新增39项，原电池尽调通过additionalZoneIds供循环议题复用，其他议题数目及原始资料不重塑。knowledge-systems新增生物6组（4全球）、循环5组（3全球），同区域分组、唯一成员、日期及明确关系门禁保留；LEAP→TNFD、工信部配套调整→电池规章、欧盟未售品公告→ESPR均据原文，不推断跨国法律层级。

新增6条趋势、17条本地特点、6条learning，沿原解析器由新鲜参考派生来源。具体报告/指南并非法律，旧案例不是新事件；历史判决、规则提醒及融资/运营实践分别表述。KnowledgeSystemLibrary只增加两议题专用简短导语，既有中国归并、状态筛选、6条分页及3条案例展示不改。Ingka跨市场运营资料保留全球范围，不按总部增加国家覆盖。

ISO全文/IBAT商业数据不内嵌，未完成版本核对的国家或条约线索进入研究待核，不假称全量法律扫描。nature-circular-coverage-2026-12-09.json记录原文、定位、许可及缺口；knowledge-topic-coverage同步21/27项。评分、feed门槛和sources.json不改，原本地气候自动化草稿不纳入本批发布。

## 2026-12-09 自然议题近期动态主题门禁

lib/regulations.ts的recent-updates分支为biodiversity增加标题实质信号；只有严格的无主题公告标题允许摘要辅助，esgTopic标签及综合政策摘要中的附带词不能建立主题关联。筛选在limit之前执行，不按已知ID硬删，重抓换ID的会计规划仍被排除；默认政策查询及公开资格门禁保持原样。page-performance回归覆盖规划三条记录、其他误匹配、换ID、直接相关草案和不合格分数。

2026-12-10：每日全站流程纳入knowledge:updates并核查知识总览、全部配置专区页面及公共zones API；快讯采集、故事热点与每日速览重建保持原流程。知识扫描失败不阻断合格新闻发布，但整轮不得记成功。扫描只生成待核队列，官方原文审阅与正式知识变更仍独立进行，不能以扫描冒充更新。

## 2026-12-10 融资与评级知识证据扩展

复用knowledge-policy/systems/learning/regional-insights解析，不新增API、模型或依赖。新增38项证据及EcoVadis两项additionalZoneIds引用，最终绿色金融21项/5组，评级23项/6组。新增6条trends、20条地区特点和6条learning；商业方法按产品用途分组，地区入口不按提供者总部推导。CTBG→CTFH的补充关系据原始PDF单独记录，其他阅读分组不建立无依据法律关系。

KnowledgeSystemLibrary只增加两议题专用导语；法规阶段、60天鲜度、中国导航合并、默认全球+全部资料、原生分组和分页保持。lib/regulations.ts仅在两个recent-updates分支要求标题实质融资/ESG评价信号，无主题公告方以摘要辅助，筛选先于limit；技术性数字分类法及信用评级不靠附带词进入。默认查询、新闻数据、评分、isFeedEligible及sources.json不改。

研究台账记录版本/定位、政府与机构公开原文、受限访问及下一批；KNOWLEDGE_FINANCE_RATING_MAINTENANCE记录维护流程。knowledge-finance-rating回归验证版本/阶段、用途、跨年可比性、许可、China边界、实际罚款、历史指数和误匹配；相关新鲜度与公开门禁沿用。其他本地模型/气候/运营草稿不随本批发布。

## 2026-12-10 活动证据合同与成果浏览

新增knowledge-activities.json显式来源/条目、knowledge-activities解析器、KnowledgeActivities客户端简洁浏览；esg-events路由提前走专用分支，不调用通用法规/进展列表，不按关键词重建成果。regulations仅在esg-events的recent-updates范围返回空，默认查询兼容；专区目录卡显示实际已审成果与报告数。其余六专区仍走原地图/分组流程。

条目类型固定discussion/insight/report/award，逐类型校验必需证据、明确日期依据、来源60天新鲜度、互斥载荷与同活动同议题去重。报告需发布/活动关系、全文标记及唯一14天内成功匿名文件检查；正文获取失败、重复冲突检查或未审主机不放行。奖项同届三角色证据和评分说明缺一隐藏；结构门禁不能替代专业内容审阅。历史会议决定独立背景入口保留。

activity-document-check以有界匿名GET、已审主机白名单、最多3次安全跳转、20秒/20MiB和PDF/EOF/SHA256检验真实文件。knowledge:activity-documents原子写入当前检查，失败亦写入并非零退出，同日URL复用；页面仅导入本地快照，不请求外站。下载原文只本地验证不入库全文。API新闻合同、pipeline与评分路由不改；existing public zones API仍描述新闻关联，不冒充新活动成果集合。

## 2026-12-10 活动按大会分组排序

groupActivityConferences从已通过准入的ResolvedActivity派生大会组，key为活动年份及完整大会名，锚点为组内最新已核对eventDate，组内材料按原date排序；不推断完整会期、不写回原始数据。KnowledgeActivities先分组再过滤组内条目，去空组后每次展示6场，避免筛选重排大会或分页拆散同场内容。语义section/h2标识大会，h3标识成果，保留原下载/来源门禁和其他专区。

2026-12-10：每日速览允许当天无精选主条，出版QA按同一编辑构建器核对主条，且仍要求日期正确及至少一条有效分栏内容；不能通过凑主条阻塞合格快讯，也不能填入未精选主条。评分/精选/摘要门槛不变。

2026-12-11：每日运行器分别提交publication与活动文档下载检查，允许无变化跳过各自提交；每次暂存严格限定单一范围，不改写已推送历史。

2026-12-14：checkActivityDocument为整份报告创建共享6分钟AbortSignal，全部已审主机跳转及流式读取共用同一截止时间，不在跳转时重置预算；读取过程中更新已收字节供失败诊断。保留20MiB、PDF签名/EOF、SHA256及失败隐藏门禁；每日队列仍复用同日成功或失败。用户授权恢复重试保存原失败及新结果，完整校验成功后才更新下载状态。

2026-12-14：enrichArticleMetadata向RawMaterial.body和content.body写入同一有界原文；scope excerpt只用于范围语境，不写成完整body。合并时retainUnchangedEvaluation核对ID、精确URL、标题、发布时间、发布来源、层级、内容类型、规范空白后的摘要与正文，满足时保留已评分元数据，再按原增量窗口处理；变化输入或不可用评分不能复用。五篇受影响企业博客依据本轮前快照、固定原始材料及原双评审计恢复，保留当前故事归属及原日期。

2026-12-14：publicPublicationMetrics从getAllContents公开读取视图计算total/visible/curated，handleStatus与daily-update核验子进程共用该函数。该视图包含primary-adoptions及去重；原始mutation归档不变。修复已审KPMG原文可见、其发现归档不可见时818/819差异导致部署已完成却被误判未同步的问题。

2026-12-14：ContentItem.publicationHold保存来源日期/身份冲突的证据定位，isFeedEligible统一阻止该记录进入公共API、快讯、日报及热点。retainPublicationHold按精确原文URL独立于评分复用保留待核；合并器同时按URL查找旧待核，ID、标题或日期变化也不能绕过。adoptPrimaryContents不覆盖仍被待核的发现归档。原始分数、日期、首次收集时间不变。

2026-12-14：toHomeFeedItem投影保留publicationHold以维持isFeedEligible等价性，页面服务器先过滤再投影，公开API仍使用显式白名单且不透传该字段。新增独立待核夹具覆盖，即使真实待核样本日后清除也能防止投影重新放行。
