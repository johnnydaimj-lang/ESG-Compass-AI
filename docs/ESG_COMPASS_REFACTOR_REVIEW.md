# Competitive Research Snapshot

最新复核：2026-11-28，见文末“2026-11-28 GitHub 方案复核”。保留以下 2026-11-19 研究作为历史基线；旧统计不是当前统计。

## 1. Scope

**Company/product:** ESG Compass AI | **Category:** ESG专业信息筛选与事件解释 | **Decision supported:** 在保持轻量定位的前提下，选择值得复用的项目经验与渐进重构顺序 | **Competitors analyzed:** AIHOT、Miniflux、TrendRadar、RSSHub（均为参考对象，不等同直接商业竞品）

研究日期：2026-11-19。用户确认：同时服务“快速看重要事件”和“持续跟踪行业/议题”，并能举一反三，理解自身企业可检查或采取的行动；优先改善UI层级以及信源覆盖、重复与更新可靠性。

**Assumption｜待验证：** 默认阅读时间以现有PRD的三分钟为起点，重要性面向企业ESG、合规和研究人员。行业关注先通过筛选和可分享URL实现，不推导出个人工作台需求。

证据区分：**Fact**为代码、实测输出或原始文档可核查内容；**Inference**为面向Compass的设计判断；**Assumption**为试验目标或尚无用户验证的设想。没有安装运行四个外部项目，不背书其生产稳定性、性能或模型质量。项目版本、许可证、局限和本地统计见[研究快照](../data/research/refactor-reference-snapshot.json)。GitHub头部SHA来自当日API，已读文档为默认分支，不声称逐文件锁定到相同提交。

## 2. Competitor Snapshots

### Competitor: AIHOT

- **Positioning:** **Fact｜高** 数字生命卡兹克公开的行业热点站引擎，MIT许可；名称及Logo不在许可内。[仓库](https://github.com/KKKKhazix/AIHOT)
- **Relevant capability:** **Fact｜高** 文档单列信息增量、后续进展、代表报道、人工归属保护和同样本综述评测。[精选与校准](https://raw.githubusercontent.com/KKKKhazix/AIHOT/main/docs/selection.md)、[综述评测](https://raw.githubusercontent.com/KKKKhazix/AIHOT/main/docs/story-digest-evaluation.md)
- **Likely strength:** **Inference｜中高** 这些编辑流程与Compass接近，适合借鉴校准、证据和更正机制；本项目已经参考其分层，不需要重新实现基础流水线。
- **Likely weakness:** **Inference｜中** 当前仓库包含独立API/worker/web及工作区；整套迁入对现有Next.js发布快照架构成本较高。AI热点里的模糊事件合并偏好也不适合直接套到法规阶段。[package.json](https://raw.githubusercontent.com/KKKKhazix/AIHOT/main/package.json)
- **Key source URL:** [AIHOT](https://github.com/KKKKhazix/AIHOT)。未拿到生产信源、运营数据或实测性能，不把README的效果自述当作独立验证。

### Competitor: Miniflux

- **Positioning:** **Fact｜高** 简洁的订阅阅读器，Go/PostgreSQL技术体系，Apache-2.0许可。[仓库](https://github.com/miniflux/v2)
- **Relevant capability:** **Fact｜高** 支持订阅分类、搜索、链接规范化及多种阅读交互。[官方功能](https://miniflux.app/features.html)
- **Likely strength:** **Inference｜中** 有助于学习内容优先、低干扰浏览及按需展开，适合作为交互参考。
- **Likely weakness:** **Inference｜中高** 个人订阅收件箱并不提供Compass所需的ESG重要性判断；整套替换也会引入另一后端体系。
- **Key source URL:** [Miniflux功能页](https://miniflux.app/features.html)。借鉴交互模式，不默认加入未读数、账户和订阅管理。

### Competitor: TrendRadar

- **Positioning:** **Fact｜高** 聚合热点、RSS、AI筛选与多渠道通知的工具，GPL-3.0许可。[仓库](https://github.com/sansan0/TrendRadar)
- **Relevant capability:** **Fact｜中高** README更新记录包含RSS guid判重，分析范围和推送范围分开，以及新增内容通知等降噪安排。
- **Likely strength:** **Inference｜中** 可借鉴“完整采集分析、按增量呈现”，避免重复提醒和重复模型调用。
- **Likely weakness:** **Inference｜中高** 热榜排名与关键词热度无法单独表达ESG重大性；引入全部通知渠道和分析后台会扩大产品范围。
- **Key source URL:** [README与更新记录](https://github.com/sansan0/TrendRadar)。本轮不复用其源码或部署体系。

### Competitor: RSSHub

- **Positioning:** **Fact｜高** 面向多种网站的RSS路由项目，当前默认分支标注AGPL-3.0。[仓库](https://github.com/DIYgod/RSSHub)、[LICENSE](https://raw.githubusercontent.com/DIYgod/RSSHub/master/LICENSE)
- **Relevant capability:** **Fact｜高** 提供统一订阅通道及路由生态。[README](https://raw.githubusercontent.com/DIYgod/RSSHub/master/README.md)
- **Likely strength:** **Inference｜中** 对少数缺乏原生订阅的网站，可减少自行维护通用抓取适配器的工作。
- **Likely weakness:** **Inference｜中高** 未验证任何目标ESG路由；公共实例和上游网页变化仍可能失败，不能保证比原生RSS可靠。
- **Key source URL:** [RSSHub](https://github.com/DIYgod/RSSHub)。优先原始官方RSS/API，只对已验证缺口补通道；不将通道当作内容发布者。复制或集成代码前核对所用版本许可和集成方式。

## 3. Quick Comparison

| Dimension | ESG Compass | AIHOT | Miniflux | TrendRadar | RSSHub |
| --- | --- | --- | --- | --- | --- |
| Target customer | ESG/合规/研究人员 | 行业热点读者/站长 | 个人订阅阅读者 | 热点监测和通知用户 | 采集/订阅开发者 |
| Core use case | 重要ESG事件与企业启示 | 筛选、聚类和成刊 | 轻量阅读 | 监测、筛选及推送 | 网站转订阅 |
| Main strength | 已有专业提示词与公开质量门槛 | 编辑流程和校准 | 阅读简洁 | 增量与调度 | 适配器生态 |
| Main weakness | 日期、信源身份、进展代表稿仍有风险 | 整体迁入成本；行业方法需改写 | 不提供ESG判断 | 热度不等于重要性 | 不提供事实核验或推荐 |
| Evidence quality | 本地代码及只读测量 | 源文档与结构；未运行 | 官方文档；未运行 | README；未运行 | README及许可；未验路由 |

**Inference｜高：** 采用“现有Compass骨架＋有选择的能力借鉴”。目前没有足够证据支持整体换框架。UI与信源处理可以独立改进，不要求迁入四套系统。

## 4. So What?

**产品策略影响（三项）**

1. **Inference｜高：** 专业价值落在“发生了什么→为何重要→对哪些企业适用→应检查什么”，而不只是一段摘要。借鉴[Axios的变化/重要性先行](https://axioshq.com/smart-brevity)和[Semafor的事实与解释分层](https://www.semafor.com/article/11/06/2024/donald-trump-will-test-how-fragile-the-energy-transition-really-is)，具体建议必须仍有证据和适用条件。
2. **Inference｜高：** 将重要性、传播热度和个人/行业相关性分开。保持原ESG评分原则；传播少的一手监管更新不应被热榜压下去。[AIHOT热度方法](https://github.com/KKKKhazix/AIHOT)可参考，但不替代专业判断。
3. **Inference｜中高：** 首页突出阅读，持续跟踪依靠同一事件的进展；创新保留在解释和现有实验室入口，不增加首页大Banner或工具矩阵。[Carbon Brief](https://www.carbonbrief.org/about)的数据解释与事实核查方式可作专业内容参考。

**竞争/产品风险（两项）**

1. **Inference｜高：** 只借鉴简洁外观而保留错误日期、转载重复和主体混淆，会损害专业信任；增加信源数量无法自动修复这些问题。
2. **Inference｜中高：** 把聊天、预警、组合、知识库和报告工具都提升为首页任务，会削弱用户已确认的“快速看重点”目标。披露底稿和气候实验室继续独立迭代。

**产品机会（两项）**

1. **Inference｜高：** 复用故事聚类，让“新增进展”成为持续跟踪的核心，而非重新展示一组转载。
2. **Inference｜中高：** 在精选详情增加有适用条件的企业自查问题，将单个事件转化为可迁移的专业思考。不能从他企事件直接推定本企业同样受损或必须采取某项措施。

**待验证假设（三项）**

1. **Assumption：** 首页最多突出3–5条有依据的近期重点有助于三分钟阅读；数量不足不凑数。不能固定每日重写一条汇编充当事件。
2. **Assumption：** 用户通过轻量行业/议题筛选及保存URL即可完成多数跟踪任务，暂不需要个人账户。
3. **Assumption：** 影响对象、适用条件和一项自查问题能提升事件可用性；需请目标用户实际读案例并说明自己会做什么，不能以点击率替代验证。

## 附录 A：当前项目实际检查

**Fact｜本地快照，2026-11-19：** 1,998条发布记录，499条符合公开门槛，按现有故事规则折叠为426条，26条精选均有明确推荐理由；没有发现其推荐理由首句与摘要首句完全相同。该检查仅证明字段和字符串状态，不证明每条理由有洞见，也不等同独立事实核查。

现有[架构说明](ARCHITECTURE.md)和[第三方归属](../THIRD_PARTY_NOTICES.md)已经写明借鉴AIHOT。应保留采集/预筛/评分/理解/聚类/发布分层，以及公开页面只读发布快照的边界。

| 观察 | 证据 | 判断与优先级 |
| --- | --- | --- |
| 同一发布者只改通道，RSS得T1_5、网页得T2、API得T1 | `lib/pipeline/collect.ts:sourceTierFor`，纯函数探针复现 | **Fact**：身份与传输方式耦合；**Inference**：优先分开publisher/provenance与channel，避免通道变更影响专业可信度 |
| 空发布时间回退当前时间，RSS直接使用该值 | `collect.ts:toPublishedTimestamp/collectRssSource` | **Fact**：代码存在该路径；**Inference**：有旧文刷新的风险，未知日期应待核；未统计已有错误数量 |
| 聚类主要用14天窗口和词频余弦阈值 | `lib/pipeline/cluster.ts`、`text.ts` | **Fact**：尚无独立的阶段/事实增量判断；**Inference**：先补真实双语/新进展样本，再评估语义召回；不能据此宣称当前误合并率 |
| 故事折叠在同精选状态下优先最早发布稿 | `lib/feed-policy.ts:collapseByStory` | **Fact**：代表稿选择如此；**Inference**：新进展可见性需增强，原始事件日与最近实质进展分开 |
| 首页将全部符合条件的内容传入客户端再筛选 | `app/page.tsx`、`components/HomeClient.tsx` | **Fact**：499条本地未压缩JSON约930KB；**Inference**：分页和精简列表契约值得优先试验 |

初步30张卡片的精简投影约25.8KB，仅用于说明裁剪空间；不含完整筛选/热点元数据，不是实际RSC/HTTP大小，更不代表线上速度已提升。本次浏览器连接超时，未完成新的线上视觉与性能测量，UI判断来自组件代码。

## 附录 B：建议的最小产品形态

**Inference｜建议，未实施：**

- 主阅读流提供“重点/全部”的清楚切换，复用现有精选筛选；重点直接使用事件记录，不增加独立大区块。优先展示日期范围和最近有效更新。
- 保留“全部｜政策｜行业｜观点｜学术｜评级”和右侧实验室入口。地区/议题/行业放在一个按需展开的筛选区；行业字段覆盖不足时明确缺口，不能按关键词伪装精准行业匹配。
- 列表卡优先标题、一句变化、精选的一句重要性、来源及日期。数字分、趋势箭头和次要标签移入详情或说明；这只调整信息层级，不改变原评分和公开门槛。
- 详情用四个短问题组织：发生什么变化？影响谁及通过什么机制？哪些同类企业可借鉴？下一步核对什么及有哪些限制？普通资讯不强制生成行动要求。
- 同一事件保留稳定身份；转载折叠，提案/通过/生效、调查/裁决等不同阶段保留实质进展。来源数量不直接标成独立事实验证数量。
- “对同类企业的启示”写成有条件的检查方向；法律责任、处罚、研究因果和企业宣传分别表达证据阶段，不强行制造对立观点或伪平衡。
- 气候案例可按相关性链接到现有实验室帮助理解条件变化，但不由案例自动推算用户企业损失。

## 附录 C：渐进重构顺序与验收

| 批次 | 可交付范围 | 用户价值 / 成本 | 验收与停止条件 |
| --- | --- | --- | --- |
| 1 信源身份与时间 | 发布者身份、采集通道、原始/抓取日期分开，缺日期待核；原始有效值保留 | 专业信任高；成本中 | 同源切换通道不改变编辑等级；缺日期不变今日新闻；正常低频无更新与失败分开。涉及信源配置先审查，不自动启用候选源 |
| 2 首页减负 | 精选入口层级、精简卡片、按需筛选、分页列表契约 | 快速阅读高；成本低至中 | 390px无溢出，搜索/分类/月份可分享且语义不变；测真实响应与加载，不靠JSON估算宣称提速 |
| 3 事件与进展 | 来源文档→事实发生→持续故事分层；来源优先与最新实质变化协调 | 持续跟踪高；成本中 | 建立不少于30对人工标注样本：同文转载、中英同事、同名不同政策、同政策不同阶段、他企相似事件、旧文再报；逐类报告误并/漏并，不以总体准确率掩盖高风险误并 |
| 4 可迁移启示 | 精选事件的影响链、适用条件、来源及自查问题 | 专业洞见高；成本中 | 新旧提示词在同输入上盲评，禁止无依据事实、通用套话和强行行动要求；不批量重算全库或增加聊天入口 |

可并行做批次1的核验和批次2的静态原型；实际开发仍逐批验证后提交。首期继续使用当前Next.js和发布快照，不新增微服务、向量库、多Agent工作流或数据库迁移。只有数据增长、并发、检索质量实测证明瓶颈时，再评估相应基础设施。

量化评估应区分：抓取成功/正文可用/日期有效/近期覆盖、转载重复展示率、不同事实误合并率、已知重要事件集合的漏收率、用户是否能说明自身检查方向。点击数和内容总量不作为单独成功指标。

本轮仅研究、只读审计及提出方案；没有修改产品代码、评分规则、信源配置、PRD既定功能或线上部署。新方案采纳实施时再同步PRD、架构和对应验收。

## 后续可选产物

1. 对标行动卡：把可借鉴机制逐项对应到Compass文件和验收。
2. 管理层比较矩阵：集中比较收益、复杂度和迁移成本。
3. 未来两季度产品风险与机会：明确先后顺序和不做事项。
4. 验证假设的问题：用目标用户阅读任务检查界面和启示是否有用。

## 2026-11-28 GitHub 方案复核

### 1. Scope

**Company/product:** ESG Compass AI | **Category:** ESG 重要事件发现、核验与理解 | **Decision supported:** 在保持快讯简单的前提下选择可复用机制和下一批优化 | **Competitors analyzed:** AIHOT、TrendRadar、changedetection.io、CLIMADA；均为能力参考，不等于同定位竞品。

**Inference｜中高：** 继续使用现有 Next.js 和发布快照架构。优先补齐编辑判断与证据质量，分组件借鉴，不整体迁移。产品应帮助读者说明“发生什么变化、为何重要、自己的企业应核对什么”。

**Fact｜高：** GitHub 官方 API 已核查八个候选的默认分支、head、许可证标识和归档状态，记录于 [本次快照](../data/research/github-reference-review-2026-11-28.json)。四个主要参考均未归档。head 是元数据采样值；文档按默认分支读取，不保证每段与记录的 head 同一提交。未安装外部项目，项目声称不等于生产效果实测。

**Fact｜高：** 本地当前快照 2,852 条内部记录，693 条过公开资格，折叠为 574 个故事，公开合格精选 28 条；显式进展事项 2 个。693 条完整记录 JSON 序列化为 1,308,092 字节，仅用于发现列表数据可裁剪空间，不是 HTTP 传输大小或加载性能测量。以上统计含当前工作区已有未提交修改，不表示线上状态。

### 2. Competitor Snapshots

#### Competitor: AIHOT

- **Positioning — Fact｜高：** 数字生命卡兹克的行业热点站框架，代码声明 MIT；Compass 的 THIRD_PARTY_NOTICES 已记录对其流水线和双评分等模式的参考。不是一个尚未利用过的全新底座。[仓库](https://github.com/KKKKhazix/AIHOT)、[许可证](https://github.com/KKKKhazix/AIHOT/blob/main/LICENSE)。
- **Relevant capability — Fact｜高：** SelectBench 以人工标注的行业材料做校准；足分后仍判断具体信息增量；代表报道考虑来源身份与材料完整度；综述提示词可在同输入上并排比较。[精选与校准](https://github.com/KKKKhazix/AIHOT/blob/main/docs/selection.md)、[综述评测](https://github.com/KKKKhazix/AIHOT/blob/main/docs/story-digest-evaluation.md)。
- **Likely strength — Inference｜中高：** 最值得借鉴的是“人工样本—错误诊断—改提示词—留出样本复测”的编辑闭环，能回答 Compass 门槛是否真正有效，而不只检查代码是否严格执行 75 分。
- **Likely weakness — Inference｜中高：** AI 行业的源等级阈值、宽泛全部动态和事件合并偏好不能直接搬来。其文档允许某些未评分资料出现在全部动态；Compass 应继续待评不公开，法规阶段也不能因主题接近而自动合并。
- **Key source URL:** [精选与校准](https://github.com/KKKKhazix/AIHOT/blob/main/docs/selection.md)。本轮另查了 [配置校验代码](https://github.com/KKKKhazix/AIHOT/blob/main/packages/backend/src/sources/config-keys.ts)，可借鉴“不认识的配置直接报错”，避免无效配置静默回落通用抓取。

#### Competitor: TrendRadar

- **Positioning — Fact｜高：** 支持热榜、RSS 与定时网页搜索的资讯监测项目，仓库声明 GPL-3.0。[仓库](https://github.com/sansan0/TrendRadar)、[许可证](https://github.com/sansan0/TrendRadar/blob/master/LICENSE)。
- **Relevant capability — Fact｜高：** 搜索任务可指定主题、站点、时间窗、排除词和数量限制，同一主题多条查询合并去重；README 描述搜索相关性、站点权威度和跨日去重漏斗。[搜索配置](https://github.com/sansan0/TrendRadar/blob/master/config/search_queries.txt)、[官方说明](https://github.com/sansan0/TrendRadar/blob/master/README-EN.md)。
- **Likely strength — Inference｜中高：** 适合补齐 Compass“监管执法、极端天气经营损失、人权供应链、企业适应行动”等问题导向发现任务。当前七个 Google 通道只覆盖四家国际专业机构和三个中国监管机构，不能据此认为全球企业事件已覆盖。
- **Likely weakness — Fact｜高：** README 明示搜索结果绕过常规关键词及 AI 筛选，另有 AI 筛选失败回退关键词的设计。**Inference｜高：** 不适合直接套入 Compass 的公开发布路径；搜索相关性和网站权威分也不能证明事件重要性或原文身份。
- **Key source URL:** [官方 README](https://github.com/sansan0/TrendRadar/blob/master/README-EN.md)。只借鉴查询任务及预算管理思路，正式内容仍走 Compass 范围、日期、聚类、评分与摘要门槛；不因改搜索提供商而直接发布。

#### Competitor: changedetection.io

- **Positioning — Fact｜高：** 网页变化监测工具，仓库声明 Apache-2.0。[仓库](https://github.com/dgtlmoon/changedetection.io)。
- **Relevant capability — Fact｜高：** CSS/XPath/JSONPath 等定位过滤，差异历史，PDF 文本、大小或校验和变化监测，以及 Webhook 通知。[官方说明](https://github.com/dgtlmoon/changedetection.io/blob/master/README.md)。
- **Likely strength — Inference｜中高：** 可小范围验证“发布机构原文先行”：监测法规正文、FAQ 和实施指引，留下旧版与新版差异证据，再寻找解读；比只等媒体更新更贴合产品既定方向。
- **Likely weakness — Inference｜高：** 技术差异不等于政策进展。导航、Cookie、排版、附件重打包、FAQ 更正都可能触发变化；需标注原文版本和变化性质，不能把抓取日当法律生效日。
- **Key source URL:** [官方 README](https://github.com/dgtlmoon/changedetection.io/blob/master/README.md)。建议先拿 5–10 个已核验官方页面做后台候选试验，不把变化提醒直接塞入首页。

#### Competitor: CLIMADA

- **Positioning — Fact｜高：** ETH Zurich 等贡献者维护的气候风险与适应选项评估框架，仓库声明 GPL-3.0。[仓库](https://github.com/CLIMADA-project/climada_python)。
- **Relevant capability — Fact｜高：** 支持概率影响、避免损失、不确定性和影响函数校准；计算代码显式接收危险事件、暴露资产及影响函数，并检查匹配关系。[说明](https://github.com/CLIMADA-project/climada_python/blob/main/README.md)、[ImpactCalc 代码](https://github.com/CLIMADA-project/climada_python/blob/main/climada/engine/impact_calc.py)。
- **Likely strength — Inference｜中高：** 可作为气候实验室下一阶段的物理风险计算参考，使界面中的参数连接到可说明的危险—暴露—脆弱性链条；将一次可复算离线输出做成轻量交互，优于先堆完整 GIS 操作台。
- **Likely weakness — Inference｜高：** 仍需要适合地区、灾种和资产类型的数据、影响函数及校准。它不是完整气候世界模型，不能自动提供所有 IPCC/NGFS/IEA 情景，也不直接解决碳价风险、财务报表计量或披露结论。
- **Key source URL:** [ImpactCalc](https://github.com/CLIMADA-project/climada_python/blob/main/climada/engine/impact_calc.py)。先选一个灾种与一个有证据的示例，验证数据条件、许可和可复算性后决定是否依赖；本轮未接入或计算损失结果。

### 3. Quick Comparison

以下“适用”均为面向 Compass 的设计判断，不是效果排名。

| 维度 | Compass 当前 | AIHOT | TrendRadar | changedetection.io | CLIMADA |
| --- | --- | --- | --- | --- | --- |
| 用户任务 | 看重要 ESG 变化并理解影响 | 行业热点阅读 | 个人主题与舆情监测 | 知道具体页面改了什么 | 评估灾害与资产影响 |
| 最值得借鉴 | 保留轻量首页与证据分层 | 精选校准、信息增量评测 | 有界主题搜索 | 原文版本差异 | 科学计算与敏感性 |
| 不宜照搬 | 不因量大放松门槛 | AI 专属评分及宽松例外 | 搜索绕过发布筛选、热榜导向 | 自动把网页变化当政策进展 | 完整复杂建模界面 |
| 建议方式 | 渐进优化 | 方法和评测流程 | 查询任务设计 | 后台小范围辅助 | 离线独立验证 |
| 证据层次 | 代码与本地快照 | 官方文档及配置代码 | 官方文档及配置 | 官方功能说明 | 文档及核心计算代码 |

**补充筛选：**

- **Fact｜高：** [Miniflux](https://miniflux.app/features.html)强调阅读、响应式和精简界面，并处理正文提取与跟踪参数。**Inference｜中高：** 借鉴阅读层级，保留快讯原布局；不移入个人未读收件箱。
- **Fact｜高：** [RSSHub](https://github.com/DIYgod/RSSHub)可作为订阅适配能力参考，当前上游声明 AGPL-3.0；旧分支或 fork 的 MIT 标识不能代替当前上游许可。**Inference｜中：** 只有具体原始信源确实缺适配时再核查对应路由，不无差别接入大量订阅。
- **Fact｜高：** [Open Notebook 引用说明](https://github.com/lfnovo/open-notebook/blob/main/docs/3-USER-GUIDE/citations.md)明确引用指向整条材料，不能据此取得页码、段落定位或保证支持结论。**Inference｜高：** 后台研究可参考，公开事件详情应争取“具体事实—证据片段/位置—文档版本”的关联；不为引用功能引入公众聊天入口。
- **Fact｜中：** [ESG Sentinel](https://github.com/shreyapatro/ESG-Sentinel-Agentic-ESG-Intelligence-Sentiment-Analysis)自述把年报、新闻、情绪模型与公司评分结合；GitHub API 未返回明确许可证标识。**Inference｜高：** 领域标签相似，不代表比 Compass 成熟。新闻语气不等于 ESG 表现，披露与报道语气不同也不足以证明漂绿；暂不作为重构底座。未验证其自述模型效果。

声明许可用于筛选依赖候选，不构成对某种复制、部署或组合方式已合规的判断。本轮未复制第三方实现。

### 4. So What?

**三个策略含义：**

1. **Inference｜高：** 先校准编辑价值，再扩量。两次同模型评分有助于观察波动，却不是两个独立证据来源，也不能证明分数与专业读者判断一致。沿用 75/45 等硬门槛，先增加 ESG 人工样本及留出集，不凭对标项目改分数。
2. **Inference｜中高：** 用“事件身份与实际变化”组织内容，比更多卡片或更多渠道更有价值。后台建议区分转载、实质进展、解读、历史回顾；只有核实的新事实才能产生进展。首页仅在需要时保留小型“新增进展”提示，正文及不同观点留在详情。
3. **Inference｜中高：** 创新应发生在理解和证据层：具体影响链、有限条件下的企业自查、可复算的气候示例；不扩成企业评级、预警平台或综合研究工作台。

**两个竞争风险：**

- **Inference｜中高：** 普通 AI 聚合与摘要能力容易被替代。若只增加来源和自动摘要，专业价值很难体现；应形成可检验的编辑判断与行业知识，而非增加功能总量。
- **Inference｜高：** “有链接、有分数”容易形成可靠性错觉。检索页、转载来源、当事方声明与正式执法决定必须保留不同证据地位；多家转载也不代表多份独立核实。

**两个产品机会：**

- **Inference｜中高：** 把官方原文变化接到既有“原文—进展—解读”路径上。先监测已核验的重点文档，后台呈现差异和候选，审核后再进入详情时间线；不新建首页模块。
- **Inference｜中高：** 对少量精选事件提供“事实变化—影响机制—适用条件—企业自查”短说明，并把有数据基础的气候风险案例链接到现有实验室。没有适用证据时不生成通用行动要求。

**三个待验证假设：**

- **Assumption｜待验证：** 读者在三分钟内能从较少事件中识别更重要的变化。用相同材料的新旧卡片任务验证，衡量理解正确性与完成时间，不只看点击率。
- **Assumption｜待验证：** 主题搜索比四家机构词更能补齐企业案例。拿一份独立列出的已知重要事件清单检查漏收，并人工检查新增合格事件的比例，不能用采集数量证明覆盖率。
- **Assumption｜待验证：** 经核验的企业自查提示能产生迁移价值。让使用者说出为何与自身业务有关及下一步需核对何种资料，而不是只问“是否喜欢”。

**本地代码核查与边界：**

- **Fact｜高：** `structureMaterial` 在自动候选事实中用 `sourceName` 填主体，动作按关键词提取；这不足以识别真正采取行动的企业。显式进展使用人工成员与核验文档，不能把这一自动候选限制夸大成全部公开时间线错误。优先把事件参与方、文档发布者与报道媒体分开。
- **Fact｜高：** `clusterMaterials` 仍以原文词面余弦和默认 14 天窗口归组。**Inference｜中高：** 中英同事、跨期政策进展和相似他企事件需要独立评测；不能据此宣称已有误并率或直接接入向量库。
- **Fact｜高：** `collapseByStory` 在相同精选状态下优先最早发布稿，首页仍向客户端传全部合格记录。**Inference｜中：** 应分别解决“最新实质进展可见”与列表载荷问题；原始事件日和最近进展日不能混用，也不靠估算 JSON 大小宣称提速。
- **Fact｜高：** 评分提示词有五轴规则，但 LLM 结果仅保存单个整数及空轴值。**Inference｜中高：** 可在后台先增加简短的评分证据/降分原因和模型版本记录，供人工复核；不要把模型生成理由当作其实际内部推理，更不必在首页展开五轴雷达图。
- 本轮只有研究文档和元数据记录更新，没有修改产品功能、评分门槛、信源配置、PRD 承诺或线上部署。采纳某批后再同步 PRD、技术方案和验收。

### 后续四项可执行工作

1. **评分与聚类评测行动卡：** 选取约 100 条真实材料，覆盖重要监管、经营损失、实质行动、解读、转载、宣传及会议行程；开发样本与留出样本分开，另设中英文/不同阶段的关系样本。先报告错误类型，再决定模型或提示词变更。
2. **证据与进展比较矩阵：** 用现有两个已核验事项，验证原文版本差异、解读互链和实质进展识别，限定 5–10 个页面；预算和误报量可观察后再扩。
3. **产品机会原型：** 快讯仅小幅优化，详情试做一组有依据的影响链与自查问题，按三分钟阅读任务评估；再决定分页与数据裁剪，不增首页大区块。
4. **气候实验室验证问题单：** 用 CLIMADA 一个灾种确认数据、资产暴露、影响函数和复算结果；区分情景假设、模拟损失、历史实际损失及会计判断，验证后决定接入深度。
