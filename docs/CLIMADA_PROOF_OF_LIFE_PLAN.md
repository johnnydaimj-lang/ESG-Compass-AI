# CLIMADA 单灾种复算前置核查

2026-11-28；对应Q06/M4。状态：已完成官方版本、计算输入和运行前提核查，未安装CLIMADA、未下载灾害数据或执行引擎，不提供损失估计。

## 版本与运行条件

固定官方 [v6.2.0](https://github.com/CLIMADA-project/climada_python/releases/tag/v6.2.0)，Git标签解析为 `cc0b21516a156384f718e328c59b60138dc1775c`。已按该提交读取pyproject、constants和热带气旋影响函数源文件，URL及SHA256保存在data/evaluation/climada-readiness中。

该版本[Python约束](https://github.com/CLIMADA-project/climada_python/blob/cc0b21516a156384f718e328c59b60138dc1775c/pyproject.toml)为>=3.11,<3.14。真实联网执行环境通过py检测到Python 3.14.4、无CLIMADA，不满足版本约束；受限执行环境中的py枚举曾显示未安装，故仅凭该枚举不能断言机器完全没有Python。未尝试向现有解释器强装不兼容依赖。

已准备 [独立环境配方](../scripts/climate/climada/environment.yml)：Python3.12与CLIMADA6.2.0，使用官方建议的conda-forge路径。配方不是已解算环境锁，也不是已经安装完成；后续安装后导出依赖锁和包清单。当前无conda/mamba可用记录，仍需准备隔离运行工具，不改变现有Next.js运行依赖。

## 首个基准的限定范围

| 输入 | 拟用基准 | 当前核验状态 |
| --- | --- | --- |
| 灾种 | TC热带气旋风速，单位m/s | 从固定版本函数代码核对 |
| 危险事件 | HAZ_DEMO_H5，tc_fl_1990_2004.h5 | 常量说明为Florida的1990–2004 IBTrACS演示数据；二进制尚未下载/检查 |
| 暴露 | 同危险网格上的明确虚拟点资产，USD | 待构造；不推定真实厂房价值，不使用人口自动折算资产 |
| 影响函数 | ImpfTropCyclone.from_emanuel_usa | 固定版本存在，作用区/资产适用性仍需审查；不能套到中国或任意工业设备 |
| 输出 | 先验证单事件影响与量纲 | 无结果；年均预期损失需另核实事件频率含义 |
| 情景 | 历史演示 | 不对应未来IPCC/NGFS/IEA多情景，不用统一乘数制造结果 |

官方[演示教程](https://github.com/CLIMADA-project/climada_python/blob/cc0b21516a156384f718e328c59b60138dc1775c/doc/user-guide/climada_engine_Impact.ipynb)还包含用于说明机制的虚拟影响函数及跨区域示例。教程能运行不等于其所有参数均能用于企业披露；首批只验证匹配的US示例，不复制dummy曲线或随意缩小脆弱性来宣称适应收益。

## 可复跑检查与缺口

```powershell
npm.cmd run climate:climada-check
npm.cmd run climate:climada-check -- --online --release=v6.2.0
```

离线模式只检查可用Python及CLIMADA包；online读取官方源码元数据，不执行模型。GitHub releases API本次曾返回403；显式已核查版本通过只读Git标签解析和固定提交源码完成核查，不把网络失败写成正常就绪。记录readyToCompute=false、engineExecuted=false、impactResults=null。

计算前仍需：兼容隔离环境、实际数据下载及哈希、数据专属使用许可、暴露/函数匹配、事件频率与人工小例子独立核算。引擎GPL许可不自动覆盖所有灾害或暴露数据的再利用。只在这些条件完成后运行一次基准，再做一个有依据的敏感性变化。

本批不改变气候实验室页面、已有高温指标和IPCC/NGFS/IEA解释，不升级为任意坐标厂址损失或直接对外披露结论。下一步是准备兼容环境和验证小型数据，不是增加更多未经校准的可调滑块。

## 2026-11-28：已完成独立引擎复算

本节更新上述“尚未安装/执行”的历史状态。已在独立临时目录安装Python3.12与CLIMADA6.2.0，共259个依赖包约340MB归档；未修改系统Python或Next.js依赖。官方micromamba2.5.0安装包经SHA256核验后使用；中文路径缓存曾解析失败，改为ASCII临时环境后恢复。环境锁及复跑方式见scripts/climate/climada/README.md、conda-win-64.lock.txt。

已实际运行benchmark.py两次（第二次通过run-benchmark.ps1）。包内历史Florida数据为216个事件、2500个网格点，HDF5的SHA256为a123d7c1052ceeee34c6775fb3fefbdf2e10dd00e75d01c3ab578742574d1668。没有另行联网下载灾害数据或复制到公开数据目录。

验证通过：独立小例子核算损失率/受损比例/资产金额/频率量纲、零资产、历史风速表独立插值复核、重复运行一致、仅翻倍暴露后影响翻倍。预先设定相对1e-10、绝对USD1e-6容差。零资产时CLIMADA给出无正值暴露警告，预期为零，不是缺失数据。GDAL数据目录配置已补齐，移除过时构造接口。

历史点资产有意选在最大风速网格，明确为虚拟USD100万，不代表典型厂房；US Emanuel函数仅用于研究机制核对，不宣称校准到该点具体资产。结果保存在.local-tools/climada-benchmark/result.json，未接入页面。年均预期损失仍为null：事件频率的代表性和完整性尚无独立核查；数据专属再利用许可和科学适用性审查仍未完成。因此不分发输入二进制、不发布数值、不映射未来IPCC/NGFS/IEA情景、不生成可对外披露结论。下一步是许可和区域资产适配核查，而非直接加任意厂址损失滑块。
