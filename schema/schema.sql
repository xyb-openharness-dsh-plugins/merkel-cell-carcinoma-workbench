/* 小默宝 MerkelPal · 默克尔细胞癌（Merkel Cell Carcinoma, ICD-10: C4A）工作台数据模型（schema/0001_initial.sql，冻结）
 *
 * 家族契约：
 *   1. 零判读列：不设自动推断分期/分级/结论字段；AJCC 分期、CTCAE 等级、病理文本一律「医生原文照录」(*_record_text)；
 *   2. 显式 NULL ≠ 0：未知日期、缺失参考上限、未检测的 MCPyV 抗体滴度一律 NULL；
 *   3. 更正只新增版本（ver / superseded_by），保留历史行；
 *   4. 事实四层不合并：文档 / 导入候选 / 客观记录 / 指标分表分开。
 * MCC 专属红线：
 *   A. 病因双轨原文照录：MCPyV 状态与 CK20 核旁点状 / Syn / CgA 免疫组化只存报告原文；
 *   B. 免疫抑制背景单独成表（immune_status_history），不推算风险；
 *   C. irAE 自评 0–4 与光防护自评 0–10 为患者自评离散节点，仅存原值，一图秀不连线；
 *   D. 私密记录默认隔离：feelings_logs 缺省 is_private=1；看板/导出/AI 上下文三出口统一过滤 is_private=1。
 * 约定：裸 SELECT 一律 ORDER BY rowid。
 */

PRAGMA foreign_keys = ON;

/* ---------- 1. 档案与页面骨架（2） ---------- */
CREATE TABLE subjects (
  profile_key   TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  age           INTEGER,
  meta          TEXT,            -- 侧栏第二行摘要（年龄 · 部位 · 分期原文 · 当前阶段）
  headline      TEXT,            -- 看板顶部一句客观事实摘要
  action_plan   TEXT,            -- 医生行动计划【原话照录】，无则 NULL
  dash_keys     TEXT,            -- JSON 数组：看板快捷指标卡顺序
  created_on    TEXT,
  is_demo       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE section_titles (
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  key           TEXT NOT NULL,
  title         TEXT NOT NULL,
  ord           INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_key, key)
);

/* ---------- 2. 核心指标与化验监测（3） ---------- */
/* 4 组 8 项：tumor_virus / burden_liver / immune_blood / irae_sun */
CREATE TABLE metric_defs (
  key           TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,   -- tumor_virus / burden_liver / immune_blood / irae_sun
  unit          TEXT,
  dec           INTEGER DEFAULT 0,
  cat_type      TEXT NOT NULL,   -- lab_abs | lab_uln | lab_anc | self_node
  band_low      REAL,
  band_high     REAL,
  color         TEXT NOT NULL,
  ord           INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE metric_group_titles (
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  category      TEXT NOT NULL,
  title         TEXT NOT NULL,
  ord           INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_key, category)
);

/* 可比组 = phase_code + method + org + unit，不跨组拼接；LDH/ALT 缺 ref_high 时读模型返回 needsUln */
CREATE TABLE lab_results (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  metric_key    TEXT NOT NULL REFERENCES metric_defs(key),
  measured_on   TEXT,
  value         REAL,            -- NULL ≠ 0（未检测/缺失）
  value_text    TEXT,
  unit          TEXT,
  ref_low       REAL,
  ref_high      REAL,
  phase_code    TEXT,            -- baseline / adjuvant_rt / immunotherapy / followup
  method        TEXT,
  org           TEXT,
  report_id     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  note          TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

/* ---------- 3. MCC 专属核心业务表（8） ---------- */
CREATE TABLE mcc_pathology (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key            TEXT NOT NULL REFERENCES subjects(profile_key),
  biopsy_date            TEXT,
  histology_text         TEXT NOT NULL,   -- 病理报告原文（如「皮肤神经内分泌癌，Merkel细胞癌」）
  ck20_text              TEXT,            -- CK20 原文（如「核旁点状阳性」）
  synaptophysin_text     TEXT,
  chromogranin_text      TEXT,
  ttf1_text              TEXT,            -- TTF-1 原文（与小细胞肺癌鉴别核对）
  mcpyv_status_text      TEXT,            -- MCPyV 状态原文（LTAg IHC / PCR / 抗体），未测 NULL
  tumor_thickness_text   TEXT,            -- 肿瘤最大径/厚度原文
  lvi_text               TEXT,            -- 淋巴血管侵犯原文
  ajcc_record_text       TEXT,            -- 医生确认的 AJCC 第 8 版分期原文，不自动推算
  ajcc_basis_text        TEXT,
  other_markers_text     TEXT,            -- PD-L1 / Ki-67 等原文
  institution            TEXT,
  is_private             INTEGER NOT NULL DEFAULT 0,
  ver                    INTEGER NOT NULL DEFAULT 1,
  superseded_by          INTEGER,
  created_on             TEXT
);

CREATE TABLE lesion_sites (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  site_kind     TEXT NOT NULL,   -- primary / local_recurrence / in_transit / nodal / distant
  body_site     TEXT NOT NULL,   -- 部位原文（如「右前臂伸侧」）
  noted_on      TEXT,
  size_text     TEXT,
  sun_exposed   TEXT,            -- 暴露部位记录（原文/是/否/未知）
  note          TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE excision_records (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  surgery_date  TEXT,
  procedure_text TEXT NOT NULL,  -- 术式原文（如「广泛局部切除」）
  margin_cm_text TEXT,           -- 切缘宽度原文（如「1–2 cm」）
  margin_path_text TEXT,         -- 切缘病理原文
  reconstruction_text TEXT,
  hospital      TEXT,
  note          TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE slnb_surgery_records (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  slnb_date     TEXT,
  basin_text    TEXT,            -- 淋巴引流区原文（如「右腋窝」）
  nodes_removed INTEGER,
  nodes_positive INTEGER,
  result_text   TEXT,            -- 病理原文（如「0/2 未见转移」）
  tracer_text   TEXT,
  hospital      TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE radiation_courses (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  target_kind   TEXT NOT NULL,   -- primary_bed / regional_nodal / metastasis
  intent_text   TEXT,            -- 医嘱原文（辅助/姑息）
  site_text     TEXT,
  start_date    TEXT,
  end_date      TEXT,
  total_dose_gy REAL,
  fractions     INTEGER,
  done_fractions INTEGER,
  technique_text TEXT,
  skin_reaction_text TEXT,       -- 放射性皮炎原文（不分级判读）
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE immunotherapy_cycles (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  drug_text     TEXT NOT NULL,   -- 药名原文（如「阿维鲁单抗」「帕博利珠单抗」）
  cycle_no      INTEGER,
  cycle_date    TEXT,
  dose_text     TEXT,
  held          INTEGER NOT NULL DEFAULT 0,   -- 是否因不良反应暂停（记录，不判读）
  held_reason_text TEXT,
  hospital      TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE irae_events (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  organ_kind    TEXT NOT NULL,   -- thyroid / skin / liver / colon / lung / fatigue / other
  event_date    TEXT,
  ctcae_recorded_level INTEGER,  -- 医生/病历记录的 CTCAE 等级原值，不自动判定
  description_text TEXT,
  handling_text TEXT,            -- 处理节点原文（如「甲状腺素替代」「暂停一次」）
  resolved_on   TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE sun_protection_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  log_date      TEXT NOT NULL,
  self_score    INTEGER,         -- 光防护与皮肤自查依从自评 0–10；NULL≠0
  skin_check_done INTEGER,
  note          TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE immune_status_history (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  background_kind TEXT NOT NULL, -- transplant / cll / hiv / immunosuppressant / aging_only / none_recorded
  detail_text   TEXT,            -- 原文（如「2016 年肾移植，他克莫司维持」）
  start_date    TEXT,
  end_date      TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

/* ---------- 4. 感受、试验、复诊与资料（10） ---------- */
CREATE TABLE feelings_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  kind          TEXT NOT NULL,   -- feel(个人情绪感受) / family(照护者协作/家庭沟通)
  noted_on      TEXT NOT NULL,
  body          TEXT NOT NULL,
  author        TEXT,            -- 本人 / 配偶 / 子女
  is_private    INTEGER NOT NULL DEFAULT 1,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE trials_matches (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key           TEXT NOT NULL REFERENCES subjects(profile_key),
  record_id             TEXT NOT NULL,   -- 如 ctgov:NCT06292689
  nct_id                TEXT NOT NULL,
  title                 TEXT NOT NULL,
  overall_status        TEXT,
  phases_text           TEXT,
  has_china_site        INTEGER DEFAULT 0,
  match_tier            TEXT,            -- 优先核对 / 可讨论 / 暂不匹配 / 信息不足待补
  confirmed_matched_cnt INTEGER DEFAULT 0,
  confirmed_checked_cnt INTEGER DEFAULT 0,
  unconfirmed_items     TEXT,            -- JSON 数组：待确认项（按 0 计，不掺分）
  status_note           TEXT NOT NULL DEFAULT '登记状态，未核实',
  is_saved              INTEGER NOT NULL DEFAULT 0,
  user_note             TEXT,
  updated_on            TEXT,
  UNIQUE (profile_key, record_id)
);

CREATE TABLE visit_prep_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  item_kind     TEXT NOT NULL,   -- question(复诊提问) / checklist(携带资料) / top3(下次门诊三件事)
  title         TEXT NOT NULL,
  detail        TEXT,
  added_on      TEXT,
  answered_on   TEXT,            -- NULL = 待问/待办
  doctor_reply  TEXT,            -- 门诊后医生原话回填
  is_private    INTEGER NOT NULL DEFAULT 0,
  ord           INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE reports (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  report_key    TEXT,
  title         TEXT NOT NULL,
  kind          TEXT,            -- 病理活检报告 / 盆腔MRI / PET-CT / 放疗结束总结 / 血常规生化 / 肿瘤标志物
  reported_on   TEXT,
  source_state  TEXT,            -- 原件已登记 / 官方入口 / 未取得原件 / 仅题录
  key_finding   TEXT,            -- 关键客观描述【照录】
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  created_on    TEXT
);

CREATE TABLE documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  doc_type      TEXT,
  doc_date      TEXT,
  state         TEXT,            -- 已登记 / 已核对 / 待核对
  file_path     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  created_on    TEXT
);

CREATE TABLE meds (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  schedule_text TEXT,            -- 医嘱原文照录（如放射性直肠炎保留灌肠用药/止痛药/升白针）
  since_on      TEXT,
  note          TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE profile_facts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  fact_key      TEXT NOT NULL,   -- 原发部位核对 / FIGO分期原文 / 病理类型 / 放疗总计划 / 扩张医嘱 / 医生行动计划
  fact_value    TEXT NOT NULL,
  fact_date     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  UNIQUE (profile_key, fact_key, ver)
);

CREATE TABLE import_batches (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  imported_on   TEXT,
  source_desc   TEXT,
  status        TEXT             -- pending / partial / done / failed
);

CREATE TABLE import_candidates (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id      INTEGER NOT NULL REFERENCES import_batches(id),
  target_table  TEXT NOT NULL,   -- lab_results / reports / radiation_sessions / brachytherapy_plans …
  payload       TEXT NOT NULL,   -- JSON
  in_use        INTEGER NOT NULL DEFAULT 0, -- 核对采用才置 1；未采用不进事实层
  is_private    INTEGER NOT NULL DEFAULT 0,
  review_note   TEXT
);

CREATE TABLE import_conflicts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id      INTEGER NOT NULL REFERENCES import_batches(id),
  candidate_id  INTEGER REFERENCES import_candidates(id),
  conflict_kind TEXT,            -- duplicate / unit_mismatch / method_mismatch
  detail        TEXT,
  resolved_on   TEXT
);

CREATE INDEX idx_lab_profile_metric     ON lab_results(profile_key, metric_key, measured_on);
CREATE INDEX idx_pathology_profile      ON mcc_pathology(profile_key, biopsy_date);
CREATE INDEX idx_lesion_profile         ON lesion_sites(profile_key, site_kind);
CREATE INDEX idx_excision_profile       ON excision_records(profile_key, surgery_date);
CREATE INDEX idx_slnb_profile           ON slnb_surgery_records(profile_key, slnb_date);
CREATE INDEX idx_rt_profile             ON radiation_courses(profile_key, start_date);
CREATE INDEX idx_immuno_profile         ON immunotherapy_cycles(profile_key, cycle_date);
CREATE INDEX idx_irae_profile           ON irae_events(profile_key, event_date);
CREATE INDEX idx_sun_profile            ON sun_protection_logs(profile_key, log_date);
CREATE INDEX idx_immune_status_profile  ON immune_status_history(profile_key, background_kind);
CREATE INDEX idx_feelings_profile       ON feelings_logs(profile_key, noted_on);
CREATE INDEX idx_trials_profile         ON trials_matches(profile_key, is_saved);
CREATE INDEX idx_visit_prep_profile     ON visit_prep_items(profile_key, item_kind, ord);

/* 0002_app_setting.sql — 应用级键值设置（本机偏好、数据目录指针等；不存任何病情事实） */
CREATE TABLE app_setting (
  key           TEXT PRIMARY KEY,
  value         TEXT,
  updated_at    TEXT
);
