# 限定 ESG 的会议与媒体扩源方案

2026-11-20；用户明确要求增加国际及国内媒体，并限定为 ESG 相关报道与观点。用户已确认没有路透内容订阅，先使用可公开验证的通道。

## 价值与边界

仅删除出席预告不能填补会议洞察缺口。官方材料用于确认原文和阶段，专业媒体用于发现争议、利益相关方观点与经营影响，二者互补。保留现有轻量首页、评分、聚类与原文／解读关系，不增加会议专题工作台。

不接入综合媒体全站，也不以 COP/APEC/G20 名称作为充分条件。一般外交、人物行程、泛宏观、股价、普通油价和地缘安全新闻不在范围内。明确关联气候政策、转型融资、减排、自然与污染、企业经营风险、人权劳工或披露治理的具体事实和分析才进入下一层处理。发生在重要会议期间的非 ESG 新闻同样排除。

## 这批信源与实测

| 通道 | 定位 | 状态与范围 |
| --- | --- | --- |
| [卫报气候专题 RSS](https://www.theguardian.com/environment/climate-crisis/rss) | 国际媒体报道、评论 | 启用；仅气候专题，排除 live 标题与 /live/ 直播链接 |
| [对话地球中文 RSS](https://dialogue.earth/zh/feed/) | 中文国际环境分析媒体 | 启用；不误标为中国内地媒体，不将每日会议观察自动当作新政策进展 |
| [中国能源报社官网·生态环保](https://www.cnenergynews.cn/sthb) | 国内媒体 | 启用；仅 .item_info 正文卡片，拒绝首页综合推荐、人事与泛能源内容 |
| [APEC 官方新闻室](https://www.apec.org/what-we-achieved/newsroom) | 官方背景与机构分析 | 启用；仅新闻／博客正文，标题须有明确 ESG 议题。官方博客不是法规原文 |
| [路透社可持续发展](https://www.reuters.com/sustainability/) | 候选国际媒体 | 停用候选；本次直连 401，未验证稳定公开采集入口；不编造 RSS，不绕过访问控制 |

现有 Carbon Brief、UNFCCC、联合国新闻和 Eco-Business 继续使用，不重复添加。Carbon Brief RSS 本批复核可读。

真实适配器复测：卫报 13 条原始 → 5 条范围内；对话地球中文 10 → 5；国内生态环保 10 → 6；APEC 5 → 0。合计 16 条只是预筛候选，不是最终公开／精选数量。APEC 当前文章以总体经济、通胀、贸易等为主，没有为会议重要性放宽条件。完整时间戳、样本链接和排除记录见 `data/research/media-source-validation-2026-11-20.json`。

路透社官方 [Reuters Connect](https://reutersagency.com/content-delivery-platforms/reuters-connect/) 与 [内容交付说明](https://reutersagency.com/content-delivery-platforms/content-delivery)提供订阅内容、API/RSS 交付方式；本项目没有相应订阅，不把搜索摘要或他站转载冒充已经打通的路透原文。

## 强制范围配置与处理

SourceConfig.scope 使用版本化 profile `esg-substantive-v1`：

- allowedHosts：文章必须指向批准的发布者域名或其子域名，拒绝外域与伪造相似域名。
- 必须同时命中明确 ESG 议题和事件／分析依据，检查只使用文章标题、摘要和正文，不使用信源名称、默认 esgTopic 或会议标签作相关性依据。
- requireTopicInTitle：APEC 官方综合新闻要求标题本身也明确涉及 ESG，避免从一篇综合讲话中抽取一句背景话就放行整篇。
- excludeTitlePatterns / excludeUrlPatterns：过滤直播、滚动更新和明确范围外入口。正则或配置错误时关闭放行，不能回退至全站。
- 日期必须可解析且不能超出合理未来窗口；限定 RSS 不再把缺失日期补成采集当天。

它是范围前置门槛，不是语义核验器，也不表示存在关键词就具有实质阅读价值。通过后仍走会议会务规则、ESG 预筛、AI 评分、聚类、中文摘要质量及公开门槛。无正文或证据不足时不补造内容；观点归属具体作者／机构，不变成官方承诺。发布时仅保存既有格式的短摘要和阅读来源链接，不新增全文转载能力。

`liveSourceRuns` 对所有类型适配器统一执行 scope，避免 RSS 有过滤而网页绕过；处理旧快照时再次核验配置范围。备用通道继承父源范围，不能放宽。source:check 输出原始与范围内数量，不写发布数据。

APEC 正文没有通用 datePublished 元数据，新增 articleDateSelector，精确读取 `.eyd-page-header__date`；不使用相关报道或页脚日期。现有采集器和其他来源行为保持不变。

## 小批采集与验收

新增 `pipeline -- --mode=llm --source-ids=id1,id2`：只联网刷新指定且已启用的信源，保留完整原快照，其他已有内容沿用既有评分；无效／停用 id 或 snapshot 模式下使用该参数会拒绝运行。状态 command 和 warnings 明确这是局部采集，不代表完成全信源健康检查。

执行顺序继续为 pipeline → trace:upstream → backfill:zh → fix:summaries → 公开资格与摘要验收。新增两个 RSS 媒体接入上游候选提取，仍须单独核验才能成为官方原文。source-health.json 的其他未提交检查结果不纳入这批变更。

验收：无 ESG 的一般 APEC／宏观／油价新闻被范围门槛拒绝；气候融资分析、谈判文本争议和具体环境治理候选可继续评分；直播、错误域名、缺失日期及越权 fallback 不得放行。新增文章不自动创建原文—解读关系或新进展，仍须具体关联证据。最终入库数另以发布快照及 isFeedEligible 审计为准。
