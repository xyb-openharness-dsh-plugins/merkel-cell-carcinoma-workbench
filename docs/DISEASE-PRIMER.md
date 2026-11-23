# 疾病概要 · 默克尔细胞癌

- 项目 / 品牌：小默宝 MerkelPal
- 病种：默克尔细胞癌（Merkel Cell Carcinoma，MCC；ICD-10 C4A）
- 最后更新：2026-11-23
- 数据文件：`prototypes/<vX>/primer-data.js`（`window.DISEASE_PRIMER`，id 固定 definition / evidence / landscape / trend）
- README 对应段：`## 疾病概要`

## 1 定义（`definition`）

默克尔细胞癌是一种罕见的、原发于皮肤的神经内分泌癌，多见于老年人，好发于头颈和上肢等日光暴露部位。病因有两条已被文献描述的途径：约 80% 与 Merkel 细胞多瘤病毒（MCPyV）整合相关，约 20% 与长期紫外线损伤相关。病理报告常见免疫组化项目包括 CK20（常呈核旁点状阳性）、突触素、嗜铬粒蛋白 A。实体器官移植、慢性淋巴细胞白血病、HIV 感染等免疫抑制背景在文献中与发病相关。分期口径为 AJCC 第 8 版。

**来源**：AJCC · Cancer Staging Manual 第 8 版（Merkel Cell Carcinoma 章）· 2017 · 未取得原件，据二次来源 · 页码待核

## 2 医学资料规范和指南情况（`evidence`）

| 机构 | 文件 | 版本 / 年份 | 原件 | 本台的用途 |
| --- | --- | --- | --- | --- |
| NCCN | Merkel Cell Carcinoma 临床实践指南 | 现行版（版本号待核） | 未取得（需注册，entry 类） | 治疗手段类别列举 |
| AJCC | Cancer Staging Manual 第 8 版 · Merkel Cell Carcinoma | 2017 | 未取得 | 分期口径（只照录医生原文，不换算） |
| NCI | CTCAE v5.0 | 2017 | 公开 PDF，待挂链 | ANC / ALT 绝对阈值 |
| NMPA / 国家卫健委 | 药品说明书 / 诊疗规范 | 待核 | 未取得 | 中国适应证唯一依据（本台暂不陈述） |

- 未取得原件的，只写"存在、大致讲什么"，不引具体条文。
- 阿维鲁单抗、帕博利珠单抗的 MCC 境外说明书属 L3，不等于中国适应证。

**来源**：见上表逐行。

## 3 目前治疗全景概要（`landscape`）

### 3.1 局限期 / 区域期
- 广泛局部切除：切缘一般描述为 1–2 cm，视解剖部位而定。取舍属于医生判断。
- 前哨淋巴结活检（SLNB）：用于评估区域淋巴引流区是否有隐匿转移。
- 辅助放疗：针对原发灶床和/或区域淋巴引流区。

### 3.2 复发 / 转移后
- PD-1/PD-L1 免疫检查点抑制剂（如阿维鲁单抗、帕博利珠单抗）：指南与境外说明书列举的一线系统治疗类别；使用期间需监测免疫相关不良反应（皮肤、甲状腺、肝、肠、肺等）。

### 3.3 其他需要单列的情形
- 免疫抑制宿主（器官移植、CLL、HIV）：治疗取舍更复杂，须由多学科团队判断。

> 以上是文献与指南里列出的手段，按病期与线序排列，不代表任何一项适合你。选哪一个，这一句需要问你的医生。

**来源**：NCCN · Merkel Cell Carcinoma 指南 · 现行版 · 未取得原件，据二次来源 · 页码待核

## 4 发展趋势（`trend`）

只写已发生的事实，每条带日期：

1. 在研登记规模与阶段分布 —— 截至 2026-11-23，ClinicalTrials.gov API v2 以 `query.cond=merkel cell carcinoma` / `merkel cell cancer` 检索去重得 161 条（含干预性 146、招募/待招募 39、含中国中心 0）；中国本土登记未覆盖。
2. 分类体系 —— AJCC 第 8 版（2017）为 MCC 采用独立分期章节。
3. 监管批件 —— 境外批件与中国批件状态本台未核实，批件号未核实。

**禁止**：展望、预测、推荐、优劣比较、疗效数字对比。

**来源**：ClinicalTrials.gov API v2 · 快照 `research/mcc/manifest.json` · 2026-11-23

## 5 落地清单

- [ ] `prototypes/<vX>/primer.css` / `primer.js` / `primer-data.js`（由 mcc-builder 转写本文件四段）
- [ ] `index.html` 三处引用；顶栏「?」
- [ ] README `## 疾病概要` 四段
- [ ] `node scripts/probe-disease-primer.mjs --url <原型地址>` 全绿

## 6 验收（P1–P8）

同通用规范，待 builder 实现后填写。

## 7 本项目教训

- 中国适应证不得由境外说明书推出；NMPA 原件未取得前一律不写。
- 含中国中心 0 条不等于国内无试验。

## 唯一源约定

疾病概要内容唯一源 = `primer-data.js` 自持四段；`landscape` 末条为固定出口句（肿瘤「按病期与线序排列」），含「不代表任何一项适合你」「需要问你的医生」。
