# 小默宝 MerkelPal · 项目规格（SPEC）

> 本文件前半为 MCC 项目具体规格（M2 分析稿，2026-11-23）；后半为 starter 通用章节模板（待 builder 按阶段填写）。医学边界见 `docs/CLINICAL-DATA.md`，一图秀口径见 `docs/ONE-CHART-SPEC.md`，Schema 见 `schema/`。

## MCC-1 范围与边界
- 病种：默克尔细胞癌（NCCN #44 / 罕见病 #19，Issue #105）；仅回顾不解读、解读归医生、中国适应证只认中国官方来源、阈值标来源层级、0 患者访谈如实标注、私密三出口（看板/导出/AI 上下文）隔离。
- 临床试验：ClinicalTrials.gov 实采 161 条（2026-11-23），三档匹配：优先核对 / 可讨论 / 暂不匹配（+ 信息不足待补）。

## MCC-2 指标契约（4 组 8 项，全站唯一顺序）
| 序 | group | key | 单位 | 绘制 | ×ULN |
| --- | --- | --- | --- | --- | --- |
| 1 | tumor_virus | NSE | ng/mL | 曲线 | — |
| 2 | tumor_virus | MCPYV_TITER | 滴度（可空） | 曲线，NULL 断线 | — |
| 3 | burden_liver | LDH | U/L | 曲线 | 缺 ref_high → `needsUln` |
| 4 | burden_liver | ALT | U/L | 曲线 | 缺 ref_high → `needsUln` |
| 5 | immune_blood | TSH | mIU/L | 曲线 | — |
| 6 | immune_blood | ANC | 10⁹/L | 曲线，CTCAE v5.0 绝对阈值 | — |
| 7 | irae_sun | IRAE_GRADE | 0–4 自评 | 离散节点不连线 | — |
| 8 | irae_sun | SUN_PROTECT_SCORE | 0–10 自评 | 离散节点不连线 | — |

metric_defs.cat_type：NSE/MCPYV_TITER/TSH=`lab_abs`；LDH/ALT=`lab_uln`；ANC=`lab_anc`；IRAE_GRADE/SUN_PROTECT_SCORE=`self_node`。

## MCC-3 合成演示档案数据契约（A/B，均为合成，非真实患者）
通用：`subjects.is_demo=1`；演示"今日"= 2026-11-23（B）/ 2026-09-22（A 视角，A 的 `created_on`）；所有等级为"自评/原文记录"，无判读。`ver=1`，`superseded_by=NULL`。

### 档案 A · 赵建国（`profile_key=demo_a_zhao`）
- subjects：69 岁；meta「69 岁 · 右前臂 · MCC · AJCC IIA（医生原文）· 辅助放疗中」；action_plan「完成辅助放疗后 4 周复诊，每 3 个月皮肤及淋巴结检查（医生原话）」。
- mcc_pathology（1 行）：biopsy 2026-07-06；histology「皮肤 Merkel 细胞癌，最大径 2.4 cm」；CK20「核旁点状阳性」；Syn「阳性」；CgA「阳性」；TTF-1「阴性」；mcpyv_status「MCPyV LTAg 免疫组化阳性」；ajcc_record_text「AJCC 第 8 版 IIA 期（pT2N0M0）」；lvi「未见」。
- lesion_sites：primary / 右前臂伸侧 / 2026-07-06 / 2.4 cm / sun_exposed=是。
- excision_records：2026-07-28 广泛局部切除，切缘「1.5 cm」，切缘病理「各切缘阴性」。
- slnb_surgery_records：2026-07-28 右腋窝，removed 2，positive 0，「0/2 未见转移」。
- radiation_courses：primary_bed，辅助，右前臂术区，start 2026-09-01，end 2026-10-09（计划），50 Gy / 25 fx，done_fractions 15，skin_reaction「轻度红斑（照录）」。
- immune_status_history：aging_only「无移植/CLL/HIV 记录，高龄」。
- lab_results（**单点**，phase `adjuvant_rt`，org「某三甲医院检验科」）：NSE 2026-09-15 12.4 ng/mL（ref_high 16.3）；MCPYV_TITER 2026-07-10 value 1280（单点；method「AMERK 抗体」）；LDH 2026-09-15 186 U/L（ref 120–250）；ALT 24 U/L（ref_high 50）；TSH 2.4 mIU/L（0.27–4.2）；ANC 3.6 ×10⁹/L；SUN_PROTECT_SCORE 2026-09-15 值 7（自评）；IRAE_GRADE 无记录（未用免疫治疗；不画）。
- feelings_logs：① kind=feel，2026-09-18，「放疗第二周总担心晚上睡不着，不想让女儿知道」is_private=1；② kind=family，2026-09-19，「女儿陪同放疗，接送时间已排好」is_private=0。
- sun_protection_logs：2026-09-15 self_score 7，skin_check_done=1。
- visit_prep_items：≥3 条（问医生：放疗后复查节奏；皮肤自查频率；腋窝淋巴结自查方法）。
- trials_matches：由快照生成，不手写。
- 看板/导出/AI 上下文**不得出现**私密①。

### 档案 B · 钱明远（`profile_key=demo_b_qian`）
- subjects：74 岁；meta「74 岁 · MCC 复发转移 · AJCC IV 期（医生原文）· PD-1 免疫治疗 14 个月」。
- immune_status_history：transplant「2016 年肾移植，他克莫司维持（合成背景）」；备选说明：若 builder 需普通高龄背景可改 `aging_only`，须看板同步。
- mcc_pathology：biopsy 2024-11-18；「皮肤 Merkel 细胞癌（左颞部）」；CK20「核旁点状阳性」；Syn/CgA「阳性」；mcpyv_status「MCPyV LTAg 免疫组化阳性」；ajcc_record_text「AJCC 第 8 版 IV 期（复发后肝及远处淋巴结转移，医生原文）」。
- lesion_sites：primary 左颞部；distant 肝（2025-08 影像）；nodal 颈部。
- excision_records：2024-12-10 广泛局部切除；slnb_surgery_records：2024-12-10 左颈 Ⅱ 区，「1/3 见转移」。
- radiation_courses：2025-01-20–2025-03-05 regional_nodal 50 Gy/25 fx。
- immunotherapy_cycles：帕博利珠单抗（合成），C1=2025-09-10，每 3 周，共 20 周期至 2026-11-04 为止记录；cycle 3（2025-11-12 周）held=1，原因「皮疹，外用激素处理后推迟 1 周」。
- **8 个时间点**（measured_on，org「某三甲医院检验科」，phase：首点 `baseline`，其后 `immunotherapy`）：

| # | 日期 | NSE ng/mL(≤16.3) | LDH U/L(ref_high 250) | ALT U/L(ref_high 50) | TSH mIU/L(0.27–4.2) |
| --- | --- | --- | --- | --- | --- |
| 1 | 2025-08-28 | 48.6 | 412 | 27 | 2.10 |
| 2 | 2025-10-08 | 31.2 | 338 | 30 | 1.90 |
| 3 | 2025-12-03 | 19.8 | 276 | 34 | 0.04 |
| 4 | 2026-01-28 | 15.4 | 231 | 41 | 11.80 |
| 5 | 2026-03-25 | 14.1 | 224 | 38 | 5.60 |
| 6 | 2026-05-20 | 17.9 | 238 | 45 | 3.20 |
| 7 | 2026-08-12 | 22.6 | 262 | 39 | 2.80 |
| 8 | 2026-10-28 | 16.8 | 229 | 36 | 3.00 |

- ANC（8 点，×10⁹/L）：4.1, 3.8, 3.5, 3.2, 3.6, 3.9, 3.4, 3.7。
- MCPYV_TITER（5 点，其余 NULL；method「AMERK 抗体」）：2025-08-28 5120；2025-12-03 2560；2026-03-25 1280；2026-08-12 1280；2026-10-28 640（2025-10-08 / 2026-01-28 / 2026-05-20 为 NULL，不写 0）。
- irae_events：① skin，2025-11-12，ctcae_recorded_level=2，「躯干红色斑丘疹伴瘙痒」，处理「外用激素；治疗推迟 1 周」，resolved 2025-12-10；② thyroid，2026-01-28，ctcae_recorded_level=2，「甲状腺炎后甲减期」，处理「内分泌科会诊，开始甲状腺素替代（医嘱照录）」，resolved NULL（仍在随访）。
- IRAE_GRADE 自评节点（lab_results.value，仅节点）：2025-11-12 → 2；2025-12-03 → 1；2026-01-28 → 2；2026-05-20 → 0。
- SUN_PROTECT_SCORE 自评节点：2025-09-10 → 5；2025-12-03 → 6；2026-03-25 → 8；2026-08-12 → 8；2026-10-28 → 9。
- sun_protection_logs：与上述 5 节点同日对应，另 1 行 is_private=1（2026-06-02 note「戴帽子被邻居议论，不想外出」，self_score 4，**私密样本**）。
- feelings_logs：① feel 2026-01-30「甲减症状出现时很害怕是不是又复发」is_private=1；② feel 2026-08-14「等 8 月结果那周睡不好」is_private=1；③ family 2026-09-01「儿子请了年假陪诊」is_private=0。
- 看板/导出/AI 上下文**不得出现**私密 ①②及私密光防护行（其 SUN 节点值 4 不进一图秀，且 B 的 5 个公开节点不含该日）。
- visit_prep_items：≥4 条（甲状腺素剂量复查时间；皮疹复发处理；影像复查间隔；免疫治疗疗程问题）。

### MCC-3.1 契约自检（builder 须断言）
1. 8 个 metric_key 顺序固定；B 的 NSE/LDH/ALT/TSH 各恰 8 点；MCPYV_TITER 5 点 + 3 个 NULL；A 全为单点。
2. IRAE_GRADE / SUN_PROTECT_SCORE 渲染无连线。
3. LDH/ALT 去掉 ref_high 时返回 `needsUln`。
4. 三出口过滤后全文检索不含私密文本片段（「睡不着」「邻居议论」「又复发」「睡不好」）。
5. 演示文案不含"好转/恶化/有效/复发风险"。

# 项目规格 v0.1

状态：草案。确认人/日期：待补。不得把本模板当成已确认业务。

## 设计者与研究/场景依据

先按 DESIGN-PROMPT 与 DESIGNER-BRIEF 对齐角色、研究方法、成功标准及取舍原则，继承已有用户/场景/流程。用户需求证据和专业约束分开；癌种项目不把医生任务当患者功能。记录证据/假设→需求→候选场景取舍→功能→验收，独立高能力模型实际review写入 DESIGN-REVIEW。价值/范围变更先讨论后修订。

## 问题、用户与最小闭环

引用 BRIEF，说明输入、动作、输出、失败恢复与成功标准。

## 方案与 ADR

比较 2–3 个真实候选方案的效率、运行条件与维护成本，记录选择。明确布局为何符合主任务；目标宿主能力表：能力/官方合同/本机核验/替代路径。不要复用未经核验的版本号。

## 功能范围

链接 FEATURE-INVENTORY.csv：一级/二级页面、隐藏内容、字段、所有操作和结果回顾。稳定功能 ID 映射组件、API、测试。

## 数据与 API

实体/关系/表、事实与候选、来源、时区与单位、迁移、读模型版本。链接 SCHEMA 与 API-CONTRACT；核心校验、错误与并发/取消语义。

外部信息合同：来源及获取/核实时点、有效范围与期限、未知/冲突/过期/不可获取、事实与推断/建议/用户采纳的边界；刷新策略及哪些关键动作需要复核。获取成功不能直接设置为已核实。

## 设置与配置页面

引用 docs/SETTINGS-DESIGN.md。所有业务页设置入口、患者资料目录/迁移边界、凭据来源/状态/安全、云端逐文件同意、本地降级、临床参考数据包来源/版本/状态、草稿保存/取消/错误恢复、功能ID和验收：...

## UI 与原型一致性

原型文件/hash/确认时间、语义 token、布局、字体、大字、图表/动效、键盘与 reduce motion。链接 PARITY；偏离逐条记录依据和替代。

## 资源与 Agent

适用时填写资料目录/原生会话双状态：判定来源、当前项目与会话映射、归属异常、切换代次失效、恢复入口。见 docs/09-WORKBENCH-STATUS.md；不适用写理由。

assets 清单/许可证/包体；本地与云能力、必要依赖和降级。角色 prompt 版本、任务快照、会话 owner、工作区选择、保留草稿、输出归档/候选回写。后台调度未验不宣称可用。

### DSH 原生 AI 对话入口与面板

若工作台接入 DSH 原生 Agent：在全局顶栏提供可见的“AI 对话/打开 AI 对话”入口，写明默认开/关、连接中/已连接/不可用状态、首次点击后的创建或复用规则。原生对话面板可独立隐藏并重新打开；隐藏不结束会话、不清空工作台筛选/表单/滚动状态，也不丢弃原生草稿。面板展开后可调宽，并记录默认宽度、最小/最大边界、键盘操作与持久化范围。

布局必须区分宿主形态：CustomFrame 使用右侧原生面板和可访问的拖动分隔器；默认 35%、范围 25%–45% 是社区基线，项目可依据原型明确确认后调整。split 形态下不得另造第二个宽度状态或假 splitter；宽度只能通过目标 Desktop 支持的宿主布局合同调整。宿主不支持隐藏、重开或调宽时，列出实际限制和替代交互，不得用工作台自制聊天窗冒充原生能力。细节引用 `prompts/DSH-AGENT-PANE-INTEGRATION.md` 与 `docs/20-AGENT-PANE-DESIGN.md`，并记录 HTML 状态稿及目标 Desktop 实测证据。

## 实施与验证

按接入基线→数据/API→共享组件→完整 Tab→跨页回归→包/实机分任务。每项任务有依赖、文件边界、验收证据和状态。已有代码先比较再补齐，不盲目重写。

## 交付与发布

包版本/显示来源、安装入口/profile、官方第 8 节自测、数据保留、Demo 清理、回滚、未验证项。分别定义本机安装、业务仓库 Git 推送、GitHub Release/npm、Awesome Workbench 市场目录 PR 的目标和验收；这些是不同交付，按授权范围执行。记录市场选用的来源（npm / YAML 显式 tarball / 默认分支源码）；GitHub Release 不会自动变成市场安装源。未授权市场投稿时写“不适用”，不创建PR。

详细命令与当版官方规则见 `docs/10-MARKET-PUBLISHING.md`；项目级版本、tag、包 hash、安装Profile、发布链接、PR状态和回滚记录写入 `docs/RELEASE.md`。spec review只评审发布设计是否完整，不代替安装实测、官方验收或市场维护者审核。

## 互动设计与确认关口

引用 DESIGN-SESSION 与 UI-DESIGN：模板就绪/填写/待确认/已确认的当前状态、未决项、确认范围/人/日期。所用 UI 技能与替代方法、实际预览证据。数据等级与事实/文件/记忆/缓存分工引用 SCHEMA；选型理由、更新/失效与降级映射验收。设计修订记录影响的功能 ID，未确认模块不记为开发完成。

## HTML原型先行（业务开发前关口）

HTML路径/版本/hash、实际浏览器/尺寸/关键交互证据：...
用户确认版本/范围/人/日期：待确认；未确认范围不得进入正式业务开发。
顺序：需求与数据边界草案→HTML交互UI→实际预览→用户确认→对应业务实现。

## 数据模型演进关口

领域事实/关系、工作流实例/版本/状态、页面读模型/偏好分别由谁维护：...
SCHEMA变化矩阵：导航/布局、多视图、字段/指标扩展、流程插入/跳过/重开、来源纠正/删除、旧库/旧客户端。
每类变化的API兼容/投影更新/迁移、备份/恢复/回退证据：...
完整要求见docs/14-HTML-AND-DATA-CONTRACT.md；模拟原型结构不是最终表。


## HTML确认与数据演进约束

先交付可交互HTML工作台，记录路径/版本/hash、实际预览与用户明确确认范围到PROTOTYPE-REVIEW/PARITY，再实现已确认模块。模型独立于页面/流程，稳定ID/来源/主体/状态/revision与读模型/命令API分开；布局改变、新指标、源更正、流程先后变化需有演进示例与迁移/兼容边界。HTML可用模拟adapter，不宣称生产数据/API已实现。
