# 互动设计记录 · 小默宝 MerkelPal

状态：M1–M2 分析阶段，设计者待对齐；未经患者验证（0 访谈）。
设计提示词：docs/DESIGN-PROMPT.md；章程：docs/DESIGNER-BRIEF.md；医学边界：docs/CLINICAL-DATA.md；权威内容：docs/BRIEF.md、docs/SPEC.md。

| 决策 ID | 待解决的问题 | 已确认来源 | Agent 建议及原因 | 待确认项 | 确认人/日期 | 影响功能 ID |
| --- | --- | --- | --- | --- | --- | --- |
| DESIGN-01 | 指标数量与顺序 | 任务单 #67：4 组 8 项 | 全站唯一顺序 NSE→MCPYV_TITER→LDH→ALT→TSH→ANC→IRAE_GRADE→SUN_PROTECT_SCORE | 无 | coordinator / 2026-11-23 | 指标/一图秀 |
| DESIGN-02 | irAE 与光防护是否连线 | 任务单 #67 | 自评离散量，连线会暗示连续变化 → 只画节点 | 无 | coordinator / 2026-11-23 | 一图秀 |
| DESIGN-03 | MCPYV_TITER 缺失呈现 | 分析员建议 | NULL ≠ 0，断线并标"未检测" | 医生复核 | 待确认 | 指标 |
| DESIGN-04 | 中国适应证文案 | 任务单 #67 | 默认不展示；展示须 L1 来源 | NMPA 原件 | 待确认 | 疾病概要/试验 |
| DESIGN-05 | 私密隔离 | 任务单 #67 | 三出口统一过滤 | 无 | coordinator / 2026-11-23 | 看板/导出/AI |
| DESIGN-06 | 演示档案 | 任务单 #67 | A（赵建国 IIA，辅助放疗中）/ B（钱明远 IV 期，PD-1 14 个月）均为合成 | 无 | coordinator / 2026-11-23 | 全站演示 |

本轮已写入：CLINICAL-DATA、DESIGNER-BRIEF、SPEC（MCC 数据契约）、ONE-CHART-SPEC、DISEASE-PRIMER、schema/。
下一轮最关键的问题：NMPA 对 PD-1/PD-L1 用于 MCC 的原件核对；B 档案是否保留"肾移植"免疫抑制背景（已默认保留，demo 合成）。
