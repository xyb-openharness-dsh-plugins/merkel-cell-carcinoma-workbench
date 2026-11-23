# 小默宝 MerkelPal 一图秀开发规范（项目实例）

> 通用规范见 `docs/16-ONE-CHART-SPEC.md`；本文件只填 MCC 具体口径。参考 breast-cancer-workbench 小粉宝一图秀的曲线与节点规范（只读，未搬运词条）。
> 状态：口径已定（M2 分析稿）；R/C 项待 mcc-builder 实现后填实测值。日期：2026-11-23。指标来源：`docs/SPEC.md` §MCC-2、`docs/CLINICAL-DATA.md` §4。

## 1. 三个合同

| 合同 | 本项目口径 | 写在哪 |
| --- | --- | --- |
| 可比性 | 同 metric_key 内按 `phase_code + method + org + unit` 分组，组间断线；`MCPYV_TITER` 不同检测平台（AMERK 抗体/PCR）不同轴不连线；`IRAE_GRADE`、`SUN_PROTECT_SCORE` 为自评离散量，永不连线 | SPEC / schema `lab_results` |
| 归一化 | 每条线按该指标**全期** min/max 独立归一化；零跨度兜底画中线；图例注明"区间是全部记录的最小–最大，不是正常范围" | UI-DESIGN |
| 事实源 | 一图秀/指标卡/看板摘要/复诊导出共同读 `lab_results` + 治疗节点表（`excision_records` / `slnb_surgery_records` / `radiation_courses` / `immunotherapy_cycles` / `irae_events`）；自评节点读 `lab_results`（metric_key=IRAE_GRADE/SUN_PROTECT_SCORE）；全部经 `filterNonPrivate()` | schema / SPEC |

## 2. 指标清单（全站唯一顺序）

| 序 | 编码 | 名称 | 分类 | 单位 | 精度 | 变化口径 | 绘制 | 色系 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | NSE | 神经元特异性烯醇化酶 | tumor_virus | ng/mL | 1 | 百分比 | 曲线 | 紫 #7c5cbf |
| 2 | MCPYV_TITER | MCPyV/AMERK 抗体滴度 | tumor_virus | 滴度 | 0 | 百分比；可空 | 曲线（NULL 断线） | 紫浅 #a58bd8 |
| 3 | LDH | 乳酸脱氢酶 | burden_liver | U/L | 0 | 百分比；×ULN 缺上限 `needsUln` | 曲线 | 橙 #e08a3c |
| 4 | ALT | 谷丙转氨酶 | burden_liver | U/L | 0 | 百分比；×ULN 缺上限 `needsUln` | 曲线 | 橙浅 #eab070 |
| 5 | TSH | 促甲状腺激素 | immune_blood | mIU/L | 2 | 百分比 | 曲线 | 青 #2f9aa8 |
| 6 | ANC | 中性粒细胞绝对值 | immune_blood | 10⁹/L | 1 | 绝对差（CTCAE 绝对阈值） | 曲线 | 青浅 #6fc3cc |
| 7 | IRAE_GRADE | irAE 自评 0–4 | irae_sun | 级 | 0 | 绝对差 | **仅离散节点，不连线** | 红 #d0564f |
| 8 | SUN_PROTECT_SCORE | 光防护/皮肤自查依从自评 0–10 | irae_sun | 分 | 0 | 绝对差 | **仅离散节点，不连线** | 金 #d9a62e |

- 指标总数 8（≤30）；默认选中 ≤4：NSE、LDH、TSH、IRAE_GRADE。
- 分组名/顺序：肿瘤与病毒标志 → 负荷与肝酶 → 免疫与血象 → irAE 与光防护；指标检测页与一图秀共用同一目录。
- 颜色同组同色系，另以线型/节点形状区分（颜色非唯一手段）：曲线=圆点+实线；自评节点=方块/菱形，无线。

## 3. 治疗节点

| 类型 | 呈现 | 数据来源 | 备注 |
| --- | --- | --- | --- |
| 广泛切除 / SLNB | 菱形 + 贯穿竖虚线 | `excision_records.surgery_date` / `slnb_surgery_records.slnb_date` | 时点事件，不占 lane |
| 辅助放疗 | 独立 lane 色条 | `radiation_courses.start_date–end_date` | 进行中右端开口 |
| PD-1/PD-L1 免疫治疗 | 独立 lane 色条 + 每周期刻点；暂停周期空心刻点 | `immunotherapy_cycles` | 药名原文 |
| irAE 事件 | 三角标（点击见处理原文，不画等级判读） | `irae_events` | `is_private=1` 不画 |
| 其它 | 无则不画 | — | — |

## 4. 状态默认值

| 项 | 默认 | 说明 |
| --- | --- | --- |
| 时间范围 | 近 12 月（chips：3/6/12 月/全部） | 档案 B 14 个月须可切"全部" |
| 缩放 | 70（40–100） | 右端锚定最新日期 |
| 显示内容 | 治疗节点开 / 关键点数值开 / 变化标注关 | 关节点曲线路径 `d` 与点 `cy` 不变 |
| 固定详情 | 空 | 点选后才出现：值+单位/日期/来源/清除 |

## 5. R1–R12 核对

| 规则 | 结论 | 证据 | 偏离理由 |
| --- | --- | --- | --- |
| R1 独立归一化 + 不可比说明 | 待实现验证 | | |
| R2 单点不连线 + 空态 | 待实现验证（档案 A 全为单点） | | |
| R3 治疗条分层 | 待实现验证 | | |
| R4 只标末点 + 避让 | 待实现验证 | | |
| R5 变化口径按类型 | 口径已定（§2） | | |
| R6 `pathLength=1` 动画 | 待实现验证 | | |
| R7 ≤4 指标 + 可滚动 + 折叠 | 待实现验证 | | |
| R8 时间窗/缩放/图例一致 | 待实现验证 | | |
| R9 固定详情 + 回源 | 待实现验证 | | |
| R10 `minmax(0,1fr)` + 独立滚动 | 待实现验证 | | |
| R11 减少动效保留终态 | 待实现验证 | | |
| R12 可访问性 | 待实现验证 | | |

## 6. 验收断言 C1–C12（MCC 特化项）

C1–C12 同通用规范。MCC 追加：
- **M-C1**：IRAE_GRADE / SUN_PROTECT_SCORE 在任一窗口内均无 `<path>` 连线，只有节点（含 B 档案多节点）。
- **M-C2**：MCPYV_TITER 存在 NULL 时该处断线且无 0 值点。
- **M-C3**：LDH/ALT 缺 `ref_high` 时变化标注显示"需补参考上限"（`needsUln`），不得用默认 ULN 兜底。
- **M-C4**：`is_private=1` 记录不进入 SVG / 读数条 / 摘要。
- **M-C5**：图中不出现"好转/恶化/复发/有效"字样。

## 7. 指标卡

| 项 | 本项目值 |
| --- | --- |
| 卡片高度 | 132px（固定） |
| 背面内容 | 最近 5 次 + 首末日期 + 末值 + 来源层级 L1–L4 |
| 单点文案 | "仅 1 次记录（YYYY-MM-DD），暂不成曲线" |
| 翻转态存储 | Set（各卡独立） |

## 8. 已知偏离

| 规则/断言 | 偏离内容 | 理由 | 批准人 | 日期 |
| --- | --- | --- | --- | --- |
| R5 | IRAE_GRADE / SUN_PROTECT_SCORE 无连线，C2 单点规则扩展为"离散量永不连线" | 自评离散量连线暗示连续变化 | coordinator（任务单 #67） | 2026-11-23 |

## 9. 改动追踪

| 日期 | 改动 | 位置 |
| --- | --- | --- |
| 2026-11-23 | 初建 MCC 一图秀口径（8 指标、治疗节点、M-C1–M-C5） | 本文件 |
