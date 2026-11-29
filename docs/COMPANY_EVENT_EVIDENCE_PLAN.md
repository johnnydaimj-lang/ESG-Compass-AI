# 企业事件证据与自查：第一批交付

2026-11-29。用户优先要求原文核验/典型案例扩充，以及详情页关联/企业自查。本批保持快讯布局与评分门槛，历史材料不重发为今日新闻。

## 产品判断与交互

值得做：真实损失、计划、经营预期和恢复状态常被混淆，直接影响用户能否迁移经验。先用少量有定位的一手材料建立可回查链条，比按同议题堆相关法规更有价值。暂不建立企业档案、仪表盘或新增首页栏目。

路径：阅读摘要 → 核对一手依据及两条事实 → 看影响传导 → 按需展开自身检查。每项最多三条检查问题，必须写适用条件与判断边界；没有完整证据不显示空卡。检查提示属于编辑分析，不能冒充企业原话、法规义务或专业鉴证。已有事件保留原媒体、发布日期、来源链接与评分。

## 本批覆盖

历史案例由19增至25，均在当前五年窗口；新增6个案例：

- [POSCO恢复公告](https://newsroom.posco.com/en/poscos-pohang-works-fully-restored-all-factories-start-operation-from-the-20th/)：区分全厂恢复历程与不同产线停工时长，不采用报道中可能混淆的人员口径。
- [大众2023年前三季度公告](https://www.volkswagen-newsroom.com/en/press-releases/brand-group-core-improves-operating-profit-unit-sales-and-sales-revenue-increased-product-costs-and-interruptions-to-production-impact-profitability-17851)：经营影响以季度展示，不伪造单日洪水日期；不将所有利润变化归因洪灾。
- [保时捷2024年7月经营更新](https://newsroom.porsche.com/en/2024/company/porsche-second-quarter-half-year-profit-sales-revenue-36915.html)：下调收入预期不是已实现损失；日期为展望更新日，不猜受灾铝材供方身份。首次投资者页面读取失败，改读同公司可访问新闻稿，未以失败页冒充完整读取。
- [力拓2025年港口恢复公告](https://www.riotinto.com/news/releases/2025/shipping-resumes-at-rio-tintos-east-intercourse-island-facility-at-dampier-port)：四场气旋合计估计不归为Sean单场损失，弥补计划与已恢复装船分开。
- [中鼎南科再生水投运公告](https://www.ctci.com/www/ctci2022/page.aspx?C=0992&L=EN&XW=84)：使用投运时5000吨/日供水能力；后续扩容、实际用量和避免损失不混同。归适应措施，不宣称商业回报。
- [南非政府丰田工厂重开记录](https://www.sanews.gov.za/south-africa/toyota-plant-reopens-following-ethekwini-floods)：政府现场记录与公司披露分开署名；重开活动不等于全线满产。

三条已公开事件增加企业详情卡：

- src-j4hrr3：[Environment Agency对Essar的公告](https://www.gov.uk/government/news/essar-oil-fined-800000-for-exceeding-permit-limits-489-times)，区分80万英镑罚款与73,473英镑诉讼费；违规年份不改写为判罚年份。
- src-r4wo5u：[Prefere Resins处罚公告](https://www.gov.uk/government/news/chemical-manufacturer-fined-more-than-100k-after-pollution)，区分判罚日和公告日；未认定地下水已污染，不把储存风险写成实际火灾。
- src-1mc4acp：[罗技Chain Reaction公告](https://news.logitech.com/press-releases/news-details/2026/Logitech-Launches-Chain-Reaction-to-Accelerate-Supply-Chain-Decarbonization-towards-2030-Climate-Goals/default.aspx)，增加具体企业原文；17家供应商和计划启动不等于该计划已实现的减排效果。

这是助手原文核对与编辑分析，reviewMethod=assistant_source_check；不是独立专业gold，不用于评分校准。公开内容仍须isFeedEligible，来源域名、企业名或故事簇不会自动建立关系。新增记录不改变原内容评分、精选状态或推荐理由。

## 数据与维护

company-event-evidence.json是显式维护的证据侧表。每条绑定contentId及材料SHA256（标题、中英文摘要/正文、原文链接、发布日期），包含一手出版者、具体HTTPS地址、角色、原文日期、定位、短摘录及核对日。材料变化、重复匹配、过期修订、索引链接、缺定位、未来核对日或公开资格不符时隐藏，等待重新核对；不使用同名企业或同议题兜底。核对日期按上海日历比较，避免凌晨UTC日期错误隐藏。

CompanyEvidence在摘要后展示；同一手链接等于当前来源时不重复顶部来源框，原媒体与新增企业来源不同时两者均保留。相关sourceRefs去重。证据卡代替同条目的旧泛化ImpactCard，避免两套重复建议；政策原文/解读与进展模块继续独立工作。没有证据卡的事件保持原样。

气候案例复用CompanyLearning，卡片改为article，来源标题链接与details平级，避免把展开操作嵌入整卡超链接。原有风险/类型/排序与每次6条的展开方式保留。季度日期以季度展示，不向用户显示排序用季度末。

运行npm.cmd run evidence:company-check：离线检查3条材料绑定及6条新增案例完整性，输出本地审计，失败非零。该命令没有网络请求、模型调用、自动确认或发布功能。未来材料更新后应先原文复核，再更新绑定，不能单纯重算哈希消除失败。

## 验证与下一步

165项测试通过；离线审计3/3有效、6条新增完整，25条位于五年窗口。类型检查与生产构建通过。390/1440像素真实浏览器检查了三个详情、一手链接、默认折叠、键盘展开、案例筛选与新案例显示：无横向溢出或客户端错误。既有微信构建追踪警告仍在。技术与交互检查不代替目标用户任务测试。

后续扩展以原文可得性和经营机制差异为先，优先补人权执法、亚洲制造业和实际恢复/适应结果；不能为数量合并口径不明的金额，或给普通报道硬关联法规。持续检索与正式评分仍走已有流程，新增主题草案保持关闭。
