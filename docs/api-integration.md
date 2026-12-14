# ESG Compass API 接入说明

2026-12-14：SourceConfig增加可选articleBodyExcludeSelector，仅用于正文容器内部移除特定订阅/推广模块；既有来源未配置时不改变行为。新增三个授权企业可持续分类RSS有30天、4篇及4次正文请求预算，实际文章仍须通过source-scope、预筛及双评，公开API门槛与字段不变。

2026-12-11：公开读模型及API使用已复核primary-adoptions的一手来源、原始官方日期和独立评分；来源记录内部保留媒体发现稿。sourceRefs不再输出Calendly等预约工具链接，但其余引用仍不是一手身份或相关性核验凭据。报告下载入口当前供事件详情使用，无新增API字段。

2026-12-11内部读取契约：进展、解读和日报派生复用仅绑定当前文件快照与原有时间依赖；调用方可修改返回副本但不污染缓存，替换输入或受控写回后立即失效。热点继续按请求时间实时筛选，公开API字段、授权、限流及Cache-Control不变。发布须通过与08403c7同数据/同时点差异验收，失败撤回性能提交；详见PERFORMANCE_PHASE1_RELEASE.md。

2026-12-10底稿续写契约：新增schemaVersion=3/templateVersion=personal-research-3，context.familyKey存真实体系键、generatedAt统一检查时点；comparison.reference持原始input/context/scenario版本，派生金额/差额不用于恢复。兼容历史1/2导出，当前稿版本/来源须与目录一致；参考稿版本失配保留但阻止差额。导入最多1MiB，重建白名单字段，清除两稿全部personalChecks，未适用/非法/空白数值继续作为待改输入，不补零。加载前预览、显式替换、一次撤销，无上传/URL抓取/后台保存；MD/CSV/JSON导出两稿、输入、证据、口径检查及缺口。详见CLIMATE_WORKPAPER_RESUME_COMPARISON.md。

2026-12-10个人研究契约：气候研究底稿JSON升至schemaVersion=2/templateVersion=personal-research-2，保留旧文本字段，新增可选evidenceDetails、personalChecks、conditional；无新增网络API、不读取用户证据URL。个人自查版本保存确切输入和checkedAt，非独立验证签章，事实来源及定位必需、日期未知可空；更改依据/情景需重查。条件测算启用时三个有限非负十进制数字及理由必填，空值不补零，不适用/非法/缺项不出金额；导出输入、人民币万元、公式、限制及缺口，所有结果仍为研究草稿。JSON导入尚未开放。

2026-12-10维护契约：知识registeredOn/additionalZoneRegisteredOn表示首次登记/复用，不是原文日期或生效日；公共路由不变。候选可superseded并含supersededBy，reviewed仅为所载范围助手原文复核、非gold。source:check写data/source-checks.json；source:health保留最近管线状态，仅采用较新、7日内、同配置局部回执。来源修复不是全日更重跑，仍须原预筛、双评分与公开门槛。

日报highlights只取已有精选且有推荐理由的条目，允许少于3条或为空；普通收录不因日报排序获得精选身份。

2026-12-10 日报兼容扩展（本地）：/api/v1/public/daily及私有等价接口仍返回{ok,daily}。DailyReport新增可选editionVersion；条目新增可选lead、recommendReason、eventId。sections是包括重点的完整分类清单，调用方如需页面式不重复列表，剔除highlights中ID；新版最多3重点/12件，旧快照读取亦重验当前公开资格和当期期日，不加入新事件。热点eventId指向可打开的事件，id仍为故事ID；不能用故事ID拼事件链接。未改变现有评分、门槛或新闻库，未触发外站/模型请求。日期表示实际资料期日，不保证等于生成日；页面旧期显示最近一期。

2026-12-07内部读取分离：需要写入publication的日更流程用readStoredContents；公共接口继续readPublishedContents并应用已审原文采纳规则，公众归属及时间展示不变。缺失归档只能从本轮备份精确恢复，不用伪造记录或删除回归来绕过发布。

2026-12-07采集更新：快照和同文章RSS刷新保留已有body但不改变发布时间、事实核验状态或分数门槛；新正文非空优先，精确身份变化不跨文复用。定时入口继续完整QA、测试构建、双分支普通推送及线上时间/数量核对。

2026-11-29新增TRON官方可持续产品贸易立案RSS，来源ID eu-trade-sustainable；公开接口字段和质量门槛不变。AD768详情附官方公报C/2026/6262候选原文链接；未经显式关联不生成政策进展节点。保留RSS原始时区，公告日按11月27日，不将投诉日或调查期间当发布日期。

2026-11-28 第三批离线/手动操作：discovery:shadow -- --live仅执行一次限量RSS网络样本，非定时采集和公开API；climate:climada-check默认检查本地，--online读取官方元数据，可用--release=v6.2.0固定版本避开latest API依赖。两者产物均为内部记录，不修改source开关、生产评分和发布快照，HTTP接口及前台能力不变。原文人工阅读记录与自动请求统计分开，不将搜索候选转换成已核验事件。

2026-11-28 第二批离线命令：新增evaluation:supplement与discovery:preview；evaluation:preannotate支持--dataset，与evaluation:run共同处理独立补充集。补充来源和查询草案均不写sources/publication，不新增HTTP接口。新源未评分不可用状态不得转换为历史评分；主题查询编译不发请求、不排程，配置不支持启用或下调评分字段。详见EVALUATION_RUNBOOK.md、DISCOVERY_TASK_PLAN.md。

2026-11-28 M0实际操作新增：npm run evaluation:prepare 与 evaluation:run为离线命令，不新增HTTP端点或公共字段。内部version=1数据与预测JSON规范见 [EVALUATION_RUNBOOK.md](EVALUATION_RUNBOOK.md)。外部预测必须绑定caseId/inputHash，默认评开发集；holdout需显式选择。数据、gold、审计与结果仅供内部评测，不进入公开API；返回码0不代表生产质量验收通过。

2026-11-28 接口计划边界：[PRODUCT_IMPROVEMENT_PLAN.md](PRODUCT_IMPROVEMENT_PLAN.md) 中的 ReviewCase、ScoreAudit、DiscoveryTask、EvidenceRecord、RelationCandidate、ClimateRunManifest 均为拟议内部契约，本次不新增端点或修改公共响应。gold、调用审计及未经确认的关联不公开；新搜索不绕过 isFeedEligible。M4 仅离线计算，若以后扩展 climate-risk，需明确引擎/情景版本、覆盖、单位和验证状态，验证旧客户端兼容后再登记实际参数；计划不承诺任意坐标或全情景数值。

ESG Compass 提供两组只读 API：

- `/api/v1/public/*`：个人工作平台可直接调用，无需共享密钥。
- `/api/v1/*`：Bearer Token 鉴权版本，适合需要独立访问控制的场景。

所有接口支持跨域 `GET` 与 `OPTIONS`，公开接口默认缓存 5 分钟。

## 公共 API

线上基础地址：

```text
https://esg-compass-ai.vercel.app/api/v1/public
```

### 接口目录

```http
GET /api/v1/public
GET /api/v1/public/contents
GET /api/v1/public/contents/{id}
GET /api/v1/public/daily
GET /api/v1/public/zones
GET /api/v1/public/status
GET /api/v1/public/climate-risk?lat=31.23&lon=121.47&scenario=ssp245&window=2041–2060&variable=tasmax
```

### 内容列表

```http
GET /api/v1/public/contents?curated=true&pageSize=20
```

支持的查询参数：

| 参数 | 说明 |
| --- | --- |
| `q` | 中文或英文关键词 |
| `contentType` / `type` | `政策`、`行业`、`观点`、`学术`、`评级`，也支持 `policy` 等英文 slug |
| `curated` / `recommended` | `true` 仅返回精选，`false` 仅返回非精选 |
| `since` / `updatedAfter` | 按发布时间过滤，传入 ISO 日期时间 |
| `zone` | 知识专区 ID |
| `page` | 页码，从 1 开始 |
| `pageSize` / `limit` | 每页数量，最大 50 |

返回内容包含：

- `displayTitle`：优先中文标题。
- `displaySummary`：优先中文摘要。
- `reason`：仅精选内容返回推荐理由。
- `score`：综合评分。
- `sourceName`、`articleUrl`、`link`：来源与原文地址。
- `sourceRefs`：从来源文章提取或整理的补充链接候选，不保证全部为发布机构原文；旧记录的日期可能沿用报道日期，不应当作被引文档的发布日期。
- `zones`：所属知识专区。

### 内容详情

```http
GET /api/v1/public/contents/src-1xkvysg
GET /api/v1/public/contents/src-1xkvysg?includeBody=true
```

`includeBody=true` 时额外返回已保存的 `body` 与 `bodyZh`。

### 日报、专区和运行状态

```http
GET /api/v1/public/daily
GET /api/v1/public/zones
GET /api/v1/public/status
```

### 气候风险参考数据（公共）

`/api/v1/public/climate-risk`需要lat、lon、scenario、window、variable。scenario接受ssp126/ssp245/ssp585；window可传2021–2040、2041–2060、2081–2100，但当前只有2041–2060已预计算；variable固定tasmax。坐标按已验证0.25°格点匹配，当前仅上海ssp126/ssp245两组完整，鹿特丹和ssp585未完成，返回unavailable。调用不触发外部下载。

可用返回ok:true、status:available、record（20年baseline/future逐年计数）、summary（baselineMean/futureMean/change/gridLatitude/gridLongitude）、provenance（数据集/版本/模型/成员/许可/阈值/来源）。仅代表单模型条件投影，不是观测或厂址损失。未覆盖地点或时间窗返回200且status:unavailable，无数值；参数错误400，快照故障503。浏览器须同时检查HTTP状态与status字段。支持OPTIONS、公共CORS和已有API限流。

## 鉴权 API（业务内容）

私有接口路径与公共接口相同，但不含 `/public`：

```text
https://esg-compass-ai.vercel.app/api/v1/contents
```

请求头支持以下任一形式：

```http
Authorization: Bearer YOUR_API_KEY
```

```http
X-API-Key: YOUR_API_KEY
```

私有接口需要在本地 `.env.local` 和 Vercel 项目中配置同名环境变量：

```text
ESG_API_KEY
```

密钥只应保存在工作平台的服务端或密钥管理系统中，不要放入浏览器前端代码。

## 工作平台示例

```ts
const response = await fetch(
  "https://esg-compass-ai.vercel.app/api/v1/public/contents?curated=true&pageSize=10",
);

if (!response.ok) {
  throw new Error(`ESG Compass API ${response.status}`);
}

const payload = await response.json();
for (const item of payload.items) {
  console.log(item.displayTitle, item.displaySummary, item.reason, item.link);
}
```

增量轮询时建议每 30 至 60 分钟请求一次，并在 `since` 中使用最近 24 小时的游标，避免遗漏晚发布或后补录的内容。

## 响应约定

- 成功响应包含 `ok: true`。
- 列表使用 `pagination` 返回分页信息。
- 未找到返回 `404`。
- 鉴权失败返回 `401`。
- 服务端未配置私有密钥返回 `503`。
- 公开接口只返回通过评分与摘要质量门槛的内容。
- 公开内容资格同时排除纯会议出席、行程、日程及缺少实质 ESG 内容的会务报道；历史评分较高或来源为官方也不能绕过。具体会议成果和有证据的争议继续正常评分，响应字段不变。

新增媒体范围（2026-11-20）：SourceConfig.scope 为采集端约束，不新增公开响应字段。域名、日期、明确 ESG 主题与事件／分析依据必须同时满足；通过该门槛仍需既有评分、摘要质量和入库流程。`npm run source:check -- --source=<id>` 返回原始与范围内数量。`npm run pipeline -- --mode=llm --source-ids=id1,id2` 只刷新指定已启用来源，保留既有快照，状态明确标为局部运行；不是全信源健康检查。Reuters 候选保持停用。详见 `MEDIA_SOURCE_SCOPE_PLAN.md`。

## 2026-11-19：事项进展快照

公开内容 API 的响应字段和筛选不变。本批事项进展仅由服务端页面读取 `data/publication/event-progress.json`（version 1），通过 contentId 引用既有公开合格内容，事件详情与知识专区共用查询。没有新增接口或自动写入任务；常规采集发布不覆盖人工维护的事项文件。快照缺失或版本不支持时不显示进展模块，不回退旧内容。运营 schema 与维护步骤见 `EVENT_PROGRESS_TECHNICAL_PLAN.md`。

## 发布机构文档与解读关联

事项快照 version 1 扩展可选 `policy`（issuer、issuerHost、document、insights）。仅服务端详情页使用，不自动暴露为公开 API 字段。来源文章与官方文档分别标注；解读只引用通过公开资格校验的 contentId，不从 sourceRefs 或故事簇自动推导。`trace:upstream` 新提取链接不再继承报道发布时间，并接纳 PDF 候选；新旧链接均需核验后才可成为政策官方原文。数据结构、更新流程和首批证据见 `POLICY_SOURCE_AND_INSIGHT_PLAN.md`。

2026-11-20：policy 可选增加 eventIds，明确政策事件成员；双向查询不依赖进展节点有效。insights 反向解析为对应政策，可返回多个明确关联，始终排除不合格内容；详情列表不推荐当前文章自身。公开 API 响应未增加字段。按用户最终确认，政策页与解读页均直接展示已收录进展，专区事项入口统一使用 #event-progress；#policy-context 保留用于定位官方文档。
## 2026-11-26 采集故障与评分状态

欧盟 Press Corner：此前状态记录 HTTP 500；本次真实适配器复测成功返回 2 条符合既有过滤的材料。加入查询级重试及部分成功保留；查询失败仍输出可追溯警告，不能把一次恢复等同于上游永久稳定。

七个搜狗主通道缺 Cookie 的来源已有 Google News 备用通道成功记录，仍保留主通道配置告警。邮箱的 MAILBOX_HOST / MAILBOX_USER / MAILBOX_PASSWORD 尚缺，未伪造凭据或关闭警告。历史未匹配来源名称属于来源映射问题，不能自动映射成已验证发布机构。

ContentItem.pipeline 新增可选 scoreStatus: scored | unavailable。unavailable 内容只留内部快照供重试，所有公开列表/API沿用 isFeedEligible 拦截。LLM 缺配置或一次评分失败不再降级为启发式分数；生产采集继续使用 --mode=llm，snapshot/live 只复用既有评分，新材料保留待评，不产生可公开的启发式替代分数。2026-11-26 检查内部快照 2628 条、标记精选 27 条，未发现不满足分数/源等级门槛的精选或越界分数；该检查不追溯证明历史双次评分过程。

## 2026-11-28 搜狗切换 Google News

七个原搜狗主通道已改为 Google News RSS；国际机构使用英文检索、中国监管机构使用中文检索，不再需要搜狗 Cookie。保留来源 ID 与停用候选状态，取消搜狗自动回退；所有结果须过 ESG 范围、有效日期、去重、双次 LLM 评分及公开质量门槛。Google 条目按 T2 发现线索处理，不视为机构原文。每批最多 20 条，查询窗口 30 天；没有结果不会自动放宽查询到泛财经内容。官网原文溯源规则不变，Google 聚合链接未解析到原文时不推定原文已验证。

2026-11-28：structureMaterial可选接收ReviewedFactEvidence，默认不猜测主体/发生日期。新增StructuredFact元数据为可选字段，旧快照兼容；source_supported仅原文支持，不是政策关联或正式发布授权。评测标签及模型环境保持本地隔离。

2026-11-29：新增内部企业证据侧表和evidence:company-check命令，无公开API变更。材料hash覆盖ID、原始/中文标题摘要正文、链接及发布日期；核对方法明确为assistant_source_check，非专业gold。正文变化或证据失效需要重新核对，不允许只刷新哈希。未增信源、启用主题任务或改评分。

2026-11-29覆盖补源：新增6个已验证限定通道，ECA官方滚动入口保持disabled；用户本轮明确授权补源。RSS可显式followArticleMetadata/articleBodySelector，保留feed日期及原标题；政府PubDate兼容。backfill:zh与fix:summaries支持--ids=id,id（空、重复、未知ID拒绝），trace:upstream增加EuropaWire审计稿来源。partial pipeline不重评其他来源待评项；公开API契约未变，30/>75/45规则未变。核验矩阵存data/research/weekly-reference-coverage-2026-11-29.json。

2026-11-30：网页日期仅从单文容器/日期URL/原文元数据取得，未知不借相邻稿日期。补读后ID依最终日期稳定生成，历史ID不批量改写。新增evidence:article-dates离线核验命令，无公开API字段变更、不自动修正日期；迁移与口径见ARTICLE_DATE_INTEGRITY_PLAN.md。

2026-11-30企业气候定性底稿：新增浏览器内存三步编辑与Markdown/CSV/JSON下载，无公开或企业写API。工作包schemaVersion1/templateVersion qualitative-1恒为draft_unreviewed；依据为用户填写未核验，情景来源独立。企业资料不写日志/服务器/持久存储，情景变动须显式采用，不混入教学金额或离线CLIMADA数值。完整范围见CLIMATE_DISCLOSURE_WORKPAPER_SPEC.md。

2026-11-30知识专区：新增版本1的本地知识证据侧表（非公开新闻API契约），包含region/countryIds、文档版本/角色/日期、核对方法/定位及限制；助手来源核对不等于独立法律审查。专区链接先进入事件详情；related-policy-insights仅有真实关联时渲染。未新增API、自动信源或任务，未写publication；全球原文补采仍按KNOWLEDGE_GLOBAL_UPGRADE_PLAN.md后续批次实施。

2026-11-30补采批：新增evidence:primary-sources（默认离线；--fetch、--reference-seeds、--max=1..6）和source:pilot（固定disabled配方）；无公共写API、正式信源切换或自动调度。原文抓取成功不授予身份/关联/评分，报告只写evaluation。知识参考契约扩展adopted_future及可选effectiveOn/applicationStartsOn；PDF核对支持人工参考，自动补采本批仅HTML，其他类型明确返回待处理。回归及边界见PRIMARY_SOURCE_REVIEW_PLAN.md。

2026-12-01专区批：知识参考可选additionalZoneIds/evolution，须显式核验；无公共新闻API或关联写入。title选择器:scope读取唯一文章容器。XRB准入配方已修复但正式启用待用户单独确认，sources.json未改；试采报告sourceEnableWrites表示本次启用写入数。新增source:assess-original [--score]，固定disabled XRB配方/最多2篇，只写evaluation，不以评分条件代替完整公开资格。见KNOWLEDGE_TOPIC_FOLLOWUP_PLAN.md。

2026-12-01明确批准后：XRB官方气候来源正式enabled，已运行一次source-ids局部llm采集；新稿src-1re8435通过公开资格、分数47不精选，原始日期不刷新。未新增定时任务或API，其他来源核验日期不刷新。地区相关报道从最多100条合格候选中先选地区再截12条；公开门槛不变。发布从独立审计快照合并，未覆盖其他未提交工作，详见KNOWLEDGE_TOPIC_FOLLOWUP_PLAN.md。


## 2026-12-02 知识参考内部契约

本轮未改公开新闻API、评分/精选或sources配置。知识参考解析新增evolution.stage=amended（明确修订日），仍要求官方具体页面、日期、issuerHost及人工核对定位；只在内部知识浏览派生时间线，不能混入新闻时间线。四个中国地区使用cn/hk/mo/tw独立归属校验，历史单值“中国”仅作大陆显示兼容；混合标签/错误编码拒绝，其他地区不借用其政策。新闻主题匹配不证明法律适用，参考资料覆盖不代表自动监测接通；无原文、旧译文、未来适用与日期缺失按 [浏览方案](KNOWLEDGE_BROWSER_UPGRADE_2026-12-02.md)处理。


## 2026-12-02 阅读文案内部字段

公开新闻API既有summary/summaryZh/displaySummary和includeBody行为未改；可选leadZh/detailSummaryZh/readingCopyBasis用于内部阅读分层，不直接透传API。首页只接收已验证独立导读，详情不把bodyZh前缀当摘要；legacy/index摘要仍<=300并维持原公开门槛。新文案CLI为npm run fix:summaries -- --reading-copy --ids=<最多4个已公开ID>，默认不启用，只对指定材料单请求生成并复用有效缓存，不改范围外内容、日报或评分；失败保留原内容。一次隔离试验返回1700输入/570输出/2270总token（两条、未发布），格式通过不等于专业复核通过。详见 [实现与验证](READING_LAYERS_AND_AIHOT_REVIEW_2026-12-02.md)。


## 2026-12-02 知识参考契约

内部knowledge-policy-evidence v1允许且仅允许region=全球/status=guidance/documentKind=官方指引的countryIds为空；全球记录不允许使用国家ID。知识列表国家覆盖使用knowledgeRegionCount；全球参考独立计资料数，不视为当地法律适用。WorldMapSection地区属性收窄至name，不再传旧法规文档及阈值。无新闻API、评分、信源启用或发布数据变更。迁移账本与核对边界见[迁移核查](LEGACY_KNOWLEDGE_MIGRATION_2026-12-02.md)。


## 2026-12-03 地区解读内部字段

knowledge-policy-evidence.json v1新增可选regionalInsights集合：id、zoneIds[]、region、title、summary、evidenceIds[]、reviewedOn。每条为编辑说明，非发布机构原话；明确跨议题复用必须列zoneIds且在每个议题找到全部同地区fresh依据。resolveRegionalInsights独立解析，既有resolveKnowledgeEvidence返回结构不变，非法/跨地区/未来/过期资料不传入客户端。Web地图受控selected/onRegionChange由KnowledgeTopicBrowser管理，地区变化驱动解读，不调用LLM。公共新闻API、发布快照和来源启用不变。


## 2026-12-03 知识扫描与复核操作

npm run knowledge:updates生成data/knowledge-monitor/review-queue.json，条目含contentId/revision/sourceUrl/reviewTargets/status，状态为pending_primary_review/reviewed/dismissed；它不是公开法律关系或事件发布。npm run knowledge:inventory读取IFRS官方索引，写当日disclosure-coverage-inventory快照，区分indexed_only、partial_verified和not_locally_reviewed。37份索引条目不等于37个完成法律审阅的市场。无LLM调用、无API或sources.json变更。现有每日自动任务追加官方核查，月度heartbeat id=esg每月1日10:00上海时间复核全部登记信披依据，运行环境要求及失败保留规则见[维护规范](KNOWLEDGE_DISCLOSURE_MAINTENANCE.md)。


## 2026-12-03 财政部资料与配套解读维护

knowledge-policy-evidence.json可选officialReadings数组记录已明确核对的官方解读，字段见KnowledgeOfficialReading。不按域名、关键词自动配对；本次以财政部印发通知相关文章与对应问答核对。维护时重读父文及配套解读，分别保留reviewedOn和证据定位；失效解读隐藏，不改变父文阶段或生成新进展。财政部通知中的自愿实施安排与交易所强制主体要求保持独立。现有日常线索及月度全量复核继续覆盖新增依据，不变更新闻sources.json及筛选评分。


## 2026-12-07 国际标准官方依据维护

复用现有knowledge-policy记录及officialReadings，不改公开API。覆盖快照增加globalReferences数组（id/title/issuer/sourceUrl/documentVersion/reviewedOn），国际标准与辖区profile/法规清单分别登记。日常待复核信号增加GRI、SASB、TNFD、IFRS S1/S2关键词，沿用公开门槛及已核官方通道例外；关键词与reviewTargets均不证明标准关系或适用。月度复核全部登记原文时包含六项国际入口及S2配套修订说明，版本、采纳安排、完整性与引用权限分别核对。仅简要介绍并链接官方，不复制标准正文，不改sources.json或另设自动任务。

## 2026-12-07 第一手信息采用

公开内容查询从publication-store应用primary-adoptions，采用原文日期、来源、正文和独立评分。原事件ID保留，媒体字段由独立一手记录整体替换。新增命令node --import tsx scripts/adopt-primary.ts --review=<核验JSON>，执行前先补齐sources.json并回放验证。

## 2026-12-08 机构体系与附件维护

新增知识附件及knowledge-systems元数据，不变更新闻采集或评分。维护官方文件时须同时核对机构组、板块/辖区、阅读分层、关系证据及附件目录。sourcePageUrl是附件归属的明确原始目录，不用文件名猜来源；规范运作与专项报告规则不得自动串成效力上下级。附件版本可以不同，北交所2025原总文与2026新增附件分别说明，截图文件名不当作当前状态证明。

inventory的zoneCoverage新增documentSystems、officialAttachments、needsReviewSystemIds；无效体系保留复核提示，不自动修复关联。既有每月全量复核须读取knowledge-systems及其contextSource/关系证据、父文附件；父文修订导致体系核查落后时，重新核对并更新组，不能只批量刷新日期。新闻sources.json、门槛及事件时间线规则保持原样。

## 2026-12-08 信披动态相关性与引用背景

recent-updates查询的信披结果须满足实质主题信号；原基础查询及其他议题保持兼容，无公开API字段变更。标题和摘要的通用“披露”不再足够。人工纠正短公告时，先核本次原文的措施及时间，再核所引旧公告；补充背景应标明真实旧日期与来源，不依据标题编号推断条款或重新计算重要性分数。相关修正同步原文相同的公开记录、阅读文案哈希及故事摘要，不能只修一个事件别名。

## 2026-12-09 当前热点的统一公开口径

readHotspots在读取时按当前日期和公开内容复核，公开bundle和运营页沿用同一选择器；旧文件中的热度不能直接公开。readDaily仅在刊期generatedAt重核热点stories，既有日报其他栏目与时间不变。当前榜可能为空，这是资格过滤结果，不能自动降低评分或补入旧闻。StoryCluster可选新增hotspotRuleVersion、attentionReason，增长证据不足时trend为unknown、trendPct为空、badges为空。信源记录数量不再标作独立来源。未启用新信源、未新增付费模型调用，未重跑收集或评分。

## 2026-12-09 增量评分上线安排

可选firstCollectedAt仅为首次进入系统的采集元数据，不是原文发布日期/事件日期；重抓、翻译、补正文不能刷新，无旧值不得补造。未来接管仅覆盖实际切换后新政策，历史及旧闻补录用旧方法。当前未开放active适配器或新评分API，新增边界函数不等同已启用模型。目标12-18上海14:00起、12-17验收；现有esg-compass自动化保留08/14/20和原对话，追加最新计划/人工复核规则，不创建额外任务、不假定未来执行已成功。

## 2026-12-09 劳工人权知识持续维护

新增知识资料仍走现有证据快照，不新增采集源、不将旧指南发布为当日新闻，公开API无新增字段。knowledge:updates的线索与法律核对分离；按原日常/每月任务复核劳工人权并推进洲际缺口，共用日常限额。官方正文受限时记录真实访问状态，不能挂错误下载或将索引当作已核全部条款。具体台账及维护范围见KNOWLEDGE_LABOR_MAINTENANCE.md与labor-human-rights-coverage-2026-12-09.json。

其他议题按knowledge-topic-coverage-2026-12-09.json的缺口逐步维护；本批仅劳工及人权与可持续供应链获得扩展。日常限额仍共用，月度继续按洲复核，不能把盘点状态记成法律资料核对完成。

## 2026-12-09 供应链工具的维护与访问

未新增或启用sources.json信源、未变更新闻评分及门槛，旧版指南纳入知识库不生成当日事件。日常官方变更线索与每月扫描沿用现有任务及共用上限，增加CSDDD后续实施、PSCI/RBA/Sedex版本、RMI矿种与模板、EcoVadis方法学及链主公开要求的核对。记录登录、成员及收费条件，不接入商业平台私有API。公开原文直连受限时如实记载官方索引核对范围，不以抓取失败伪造附件。具体入口、版本与延后项见sustainable-supply-chain-coverage-2026-12-09.json。

## 2026-12-09 知识案例与供应链第二轮维护

知识案例证据表为本地人工核对资料，不新增外部API、商业平台登录采集或sources.json启用。新鲜政策证据失效会使依赖案例停止展示，须复核后更新，不以评分放行。对外知识页仅传解析后的案例与来源；不复用sourceDate为资讯发布时间，不将早年规则或起诉公告作为新资讯。

日常/月度维护继续使用原任务和共用限额，增加RBA反制决定及其对应暂停/撤销检查、链主准则版本/签约实体/时限、EcoVadis奖牌规则差异和案例司法阶段核对。新源失败保留真实访问状态；CCCMC官方入口尚待验证，不能据企业证书或第三方复制件直接发布指南。详细覆盖和暂缓项见supply-labor-round2-2026-12-09.json。本批发布不包含此前周度自动化留在本地的气候案例改动。

## 2026-12-09 自然与循环知识维护

公开接口合同不新增字段；现有ZoneDetailPage经policy/system/learning解析后展示新资料，不触发新闻采集或重评分。ISO、ENCORE、IBAT仅保留许可范围内的说明与官方入口，不接入付费API、不复制受限数据。新增文档不是启用sources.json候选源。

原日常和月度知识维护纳入这两议题，工作量与频次不变，优先复核TNFD/SBTN/GRI版本、EUDR分期、英格兰BNG、各地包装EPR、电池护照/尽调字段、工信部新规和旧文件废止及加拿大FPR状态。历史判决不写成当日事件，融资/回购数量不推成生态成果或利润。完整范围与下一批见KNOWLEDGE_NATURE_CIRCULAR_MAINTENANCE.md。

## 2026-12-10 绿色金融与评级知识更新

公开合同不新增字段；现有专区通过证据、分组、地区特点及learning展示新资料。额外评级引用复用已审EcoVadis方法，不重新抓取受限问卷、不调用付费评级数据、不启用sources.json。两个专区近期动态增加主题筛选，不重写事件或评分。

延续原日常/每月维护频次与共用每日重点市场限额，复核目录、转型和贷款解释、评级版本、英国2028实施节点、欧盟登记/过渡、印度通函、自愿守则及纠错/投诉流程。历史案例与规则提醒不生成新快讯，受限来源记录实际核对范围，见KNOWLEDGE_FINANCE_RATING_MAINTENANCE.md。

## 2026-12-10 ESG活动的专用知识材料

/zones/esg-events读取data/knowledge-activities.json和data/knowledge-monitor/activity-document-checks.json，不从政策关键词聚合；/zones目录卡显示其解析后的精选成果数。现有公开新闻/zones API合同未改，所述新闻关联数量不是活动成果数量。活动知识材料不自动成为新闻、每日动态或评分输入。

日常及月度维护读取prompts/knowledge-activity-selection.md，运行npm.cmd run knowledge:activity-documents核验原文下载，同日复用；检查只针对已审报告URL/发布方，不启用新源、不抓付费或登录内容。失败立即写入快照并隐藏对应报告，维护者独立提交知识检查状态并验证Production，不能让publication自动提交混入其他改动。具体限额、过期策略和缺口见KNOWLEDGE_ACTIVITIES_MAINTENANCE.md。

2026-12-14：跟随RSS元数据取得的body在原文归档与运行评分输入间保持一致，沿用8000字符采集预算；内部范围摘句不能覆盖body。该修复不扩大正文API访问范围或修改列表摘要长度，已有同文章阅读副本仍须按readingCopyBasis校验。

2026-12-14：public status的totalPublished/totalVisible/curated与部署验证均按公开读取视图（已审原文替换、去重、isFeedEligible）计算；接口字段及公开门槛不变。QA保留原始归档检查，原始条目数量或资格不直接替代公共状态统计。

2026-12-14：新增可选内部publicationHold用于来源身份或日期待核，既有字段向后兼容。带待核记录不进入公开读取结果，公共接口不透传待核原因；同文章刷新和已审替换不能隐式解禁，完成明确复核后移除待核。原始归档、评分与历史时间保持原值。
