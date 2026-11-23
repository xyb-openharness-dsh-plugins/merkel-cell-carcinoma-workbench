/* 36 号 · 疾病概要数据（默克尔细胞癌 · 小默宝 MerkelPal · NCCN #44 · 罕见病 #19 · ICD-10: C4A）
 * 状态：0 患者访谈 · 0 临床医生现场审阅；内容依据 docs/DISEASE-PRIMER.md 与实测快照整理。
 * 趋势段严守事实口径，禁止出现展望/预测/疗效判断禁词。
 */
window.DISEASE_PRIMER = {
  brand: "小默宝",
  name: "默克尔细胞癌",
  en: "Merkel Cell Carcinoma（ICD-10: C4A · NCCN #44）",
  updated: "2026-11-23（0 患者访谈 · 0 临床现场审阅 · 据指南与实测快照整理）",
  sections: [
    {
      id: "definition",
      title: "定义",
      intro: "默克尔细胞癌是一种罕见的、原发于皮肤的神经内分泌癌，多见于老年人，好发于头颈和上肢等日光暴露部位。病因有两条已被文献描述的途径：约 80% 与 Merkel 细胞多瘤病毒（MCPyV）整合相关，约 20% 与长期紫外线损伤相关。病理报告常见免疫组化项目包括 CK20（常呈核旁点状阳性）、突触素、嗜铬粒蛋白 A。实体器官移植、慢性淋巴细胞白血病、HIV 感染等免疫抑制背景在文献中与发病相关。分期口径为 AJCC 第 8 版。",
      points: [
        "病因双轨机制：约 80% 病例与 Merkel 细胞多瘤病毒（MCPyV）基因组克隆性整合及大 T 抗原（LTAg）表达相关；约 20% 为病毒阴性，与长期紫外线（UV）累积光损伤导致的高肿瘤突变负荷相关。",
        "病理与免疫组化特征：原发于真皮层的小圆蓝细胞恶性肿瘤，CK20 常呈特征性核旁点状（paranuclear dot-like）阳性，突触素（Syn）及嗜铬粒蛋白 A（CgA）阳性，TTF-1 阴性（用于鉴别小细胞肺癌皮肤转移）。",
        "免疫抑制背景：实体器官移植后长期免疫抑制、慢淋、HIV 感染或自身免疫病使用免疫抑制剂患者发病风险显著升高，病程更为恶性。",
        "分期口径：采用 AJCC 癌症分期手册第 8 版（皮肤 Merkel 细胞癌章），区分为病理分期（需前哨淋巴结活检 SLNB）与临床分期。本工作台仅原样照录医生确认的分期原文，不自动推算或修改分期。"
      ],
      sources: [
        { org: "AJCC", doc: "Cancer Staging Manual 第 8 版 · Merkel Cell Carcinoma 章", version: "2017", original: true, kind: "registry", url: "https://www.facs.org/quality-programs/cancer-programs/american-joint-committee-on-cancer/", note: "AJCC 第 8 版独立分期章节规范" },
        { org: "世界卫生组织（WHO）", doc: "ICD-10 C4A Malignant neoplasm of Merkel cell carcinoma 条目", version: "ICD-10 现行版", original: true, kind: "registry", url: "https://icd.who.int/browse10/2019/en#/C4A", note: "WHO 官方疾病分类编码入口" }
      ]
    },
    {
      id: "evidence",
      title: "医学资料规范和指南情况",
      intro: "下表汇总默克尔细胞癌的主要国内外诊疗指南、分期规范、不良事件分级标准及临床试验登记索引。是否适用某一条款，由肿瘤外科、放疗科与肿瘤内科多学科团队结合个体病理与免疫状态判断。",
      table: {
        head: ["资料名称", "发布方", "版本/日期", "语言", "原件与入口"],
        rows: [
          ["NCCN Guidelines: Merkel Cell Carcinoma（NCCN #44）", "美国国家综合癌症网络（NCCN）", "现行系列", "英文", { kind: "hub", text: "官方入口（需自行注册）", url: "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1448", note: "官方固定入口（需读者自行免费注册查看全文；本台未取得最新全文 PDF，不用于背书中国适应证）" }],
          ["AJCC Cancer Staging Manual 第 8 版 MCC 章节", "美国癌症联合委员会（AJCC）", "2017", "英文", { kind: "hub", text: "官方概览", url: "https://www.facs.org/quality-programs/cancer-programs/american-joint-committee-on-cancer/", note: "分期口径（只照录医生原文，不换算）" }],
          ["NCI CTCAE v5.0 常见不良事件评价标准", "美国国家癌症研究所（NCI）", "2017-11-27", "英文", { original: true, kind: "pdf", url: "https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/ctcae_v5_quick_reference_5x7.pdf", text: "官方 PDF 原件", note: "ANC 绝对阈值及免疫相关不良反应 (irAE) 分级规范" }],
          ["中国罕见病目录（第一批 / 第二批）", "国家卫生健康委等部委", "2018 / 2023", "中文", { kind: "hub", text: "卫健委官方收录", url: "https://www.nhc.gov.cn/yzygj/s7659/201805/de23b827ea8049fb8c5bf564d7dfeb50.shtml", note: "罕见病目录收录依据" }]
        ]
      },
      sources: [
        { org: "NCCN", doc: "NCCN Clinical Practice Guidelines in Oncology: Merkel Cell Carcinoma", version: "现行版", url: "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1448", note: "系统治疗类别列举" },
        { org: "NCI", doc: "Common Terminology Criteria for Adverse Events (CTCAE) v5.0", version: "2017-11-27", original: true, kind: "pdf", url: "https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/ctcae_v5_quick_reference_5x7.pdf", note: "实验室指标绝对阈值" }
      ]
    },
    {
      id: "landscape",
      title: "目前治疗全景概要",
      intro: "以下整理文献与临床指南中记载的局限期、区域期与晚期系统治疗手段。实际治疗决策须由主管医疗团队结合患者年龄、皮损部位、SLNB 结果及全身状况综合制定。",
      points: [
        "局限期手术广泛局部切除：原发灶推荐 1–2 cm 切缘的广泛局部切除（WLE）或 Mohs 显微描记手术（MMS），争取切缘组织学阴性。",
        "前哨淋巴结活检（SLNB）：对临床淋巴结阴性（cN0）患者强烈推荐行 SLNB 评估隐匿转移；SLNB 阳性者建议区域引流区放疗或清扫。",
        "术后辅助放疗：原发灶床辅助放疗（通常 50–56 Gy）可显著降低局部复发率；高危区域淋巴引流区亦常行辅助放疗。",
        "复发或晚期转移系统治疗：PD-1/PD-L1 免疫检查点抑制剂（如阿维鲁单抗、帕博利珠单抗等）为文献与指南列举的一线推荐，需规律监测皮肤、甲状腺、肝、肺等 irAE 不良反应。",
        "免疫抑制特殊人群：伴肾移植、慢淋等免疫受损患者治疗更为复杂，免疫抑制剂减量或免疫检查点抑制剂使用风险需专科多学科会诊。",
        "以上是文献与指南里列出的手段，按病期与线序排列，不代表任何一项适合你。选哪一个，这一句需要问你的医生。"
      ],
      closing: "以上是文献与指南里列出的手段，按病期与线序排列，不代表任何一项适合你。选哪一个，这一句需要问你的医生。",
      sources: [
        { org: "NCCN", doc: "Merkel Cell Carcinoma 指南", version: "现行版", url: "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1448", note: "多学科治疗路径参考" }
      ]
    },
    {
      id: "trend",
      title: "发展趋势",
      intro: "以下仅记录已发生的规范更新、免疫治疗临床进展与 2026-11-23 ClinicalTrials.gov 实测登记数量，不作疗效推测或结果判断。",
      points: [
        "免疫检查点抑制剂一线地位巩固：JAVELIN Merkel 200 与 KEYNOTE-017 等里程碑试验证实抗 PD-1/PD-L1 单抗在晚期转移性 MCC 中的持久缓解效应。",
        "临床试验登记实测规模：2026-11-23 从 ClinicalTrials.gov API v2 以 merkel cell carcinoma / merkel cell cancer 检索并去重后共录得 161 条登记记录，其中直接相关 156 条、干预性研究 146 条、处于招募或待招募状态 39 条、包含中国研究中心 0 条（如实标注，国内研究需补查 ChiCTR）。",
        "新型免疫联合与细胞治疗探索：在研登记项目涵盖双免疫检查点阻断（如 CTLA-4 + PD-1）、瘤内注射溶瘤病毒、TLR 激动剂、以及靶向 MCPyV 大 T 抗原的 TCR-T 细胞免疫疗法等。",
        "病毒状态分层与无创液体活检监测：针对 MCPyV 癌蛋白抗体（如 AMERK 滴度）与循环肿瘤 DNA（ctDNA）在随访中早期预警复发的研究正持续推进。"
      ],
      sources: [
        { org: "ClinicalTrials.gov（美国国家医学图书馆）", doc: "默克尔细胞癌专项实测检索快照（2026-11-23，161 条去重记录）", version: "2026-11-23 实采", original: true, kind: "dataset", url: "https://clinicaltrials.gov/search?cond=merkel%20cell%20carcinoma", note: "本仓 research/trials-snapshot.json 实测留痕；登记状态未核实，登记 ≠ 有效" }
      ]
    }
  ]
};
