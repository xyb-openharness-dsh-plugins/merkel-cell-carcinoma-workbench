# Schema 冻结合同（小默宝 MerkelPal · 默克尔细胞癌工作台）

- 冻结版本：`v0.1.0`
- 初始迁移：`schema/0001_initial.sql`（24 张业务表）；`schema/0002_app_setting.sql`（app_setting 1 张设置表）；`schema/schema.sql` = 0001 + 0002 同源合并。
- 0001 SHA-256：`099052d569c6a02439444b544c465285b8d7fc0c8b8a643bb6b1ad194e36fdbf`
- 业务表数量：24 张（零判读列，已过 `scripts/check-schema-words.mjs`），另有 app_setting 1 张应用设置表。

## 业务表清单
subjects, section_titles, metric_defs, metric_group_titles, lab_results, mcc_pathology, lesion_sites, excision_records, slnb_surgery_records, radiation_courses, immunotherapy_cycles, irae_events, sun_protection_logs, immune_status_history, feelings_logs, trials_matches, visit_prep_items, reports, documents, meds, profile_facts, import_batches, import_candidates, import_conflicts

## 迁移只增不改约束
1. `0001_initial.sql` 冻结后不得直接修改；演进一律新增 `0003_*.sql` 等编号文件。
2. 每次建库/升级写入 `schema_migrations(migration, sha256, applied_at)`（由运行时迁移器创建），保证幂等。
3. 所有裸 SELECT 带 `ORDER BY rowid`。
4. 私密表 `feelings_logs` 默认 `is_private = 1`；`lab_results / irae_events / sun_protection_logs / lesion_sites / immune_status_history` 等可标 `is_private=1`。看板摘要、复诊导出、AI 对话上下文三出口统一经 `filterNonPrivate()` 剔除。
5. 零判读：AJCC 分期、CTCAE 等级、MCPyV/CK20 结果仅存医生/报告原文（`*_record_text`、`ctcae_recorded_level`）；×ULN、趋势、阈值带全部读模型动态计算。
6. 8 项指标 key 全站唯一顺序：NSE, MCPYV_TITER, LDH, ALT, TSH, ANC, IRAE_GRADE, SUN_PROTECT_SCORE（`metric_defs.key`）。
