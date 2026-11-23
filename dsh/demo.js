/**
 * 合成演示档案播种器（小默宝 MerkelPal · 默克尔细胞癌工作台）。
 * 严格对应 docs/SPEC.md §MCC-3 与 docs/CLINICAL-DATA.md：
 *   - 档案 A：demo_a_zhao（赵建国 · 69岁 · 右前臂MCC · AJCC IIA期 · 术后放疗中）
 *   - 档案 B：demo_b_qian（钱明远 · 74岁 · 左颞部复发远处转移 · AJCC IV期 · PD-1免疫治疗14个月）
 * 所有演示档案均显式标记 is_demo = 1，与用户新建真实档案（is_demo = 0）并行共存。
 */

export const METRIC_DEFS_SEED = [
  { key: 'NSE', title: '神经元特异性烯醇化酶 (NSE)', category: 'tumor_virus', unit: 'ng/mL', dec: 1, cat_type: 'lab_abs', band_low: 0, band_high: 16.3, color: '#7c5cbf', ord: 1 },
  { key: 'MCPYV_TITER', title: 'MCPyV/AMERK 抗体滴度', category: 'tumor_virus', unit: '滴度', dec: 0, cat_type: 'lab_abs', band_low: 0, band_high: 10000, color: '#a58bd8', ord: 2 },
  { key: 'LDH', title: '乳酸脱氢酶 (LDH)', category: 'burden_liver', unit: 'U/L', dec: 0, cat_type: 'lab_uln', band_low: 120, band_high: 250, color: '#e08a3c', ord: 3 },
  { key: 'ALT', title: '谷丙转氨酶 (ALT)', category: 'burden_liver', unit: 'U/L', dec: 0, cat_type: 'lab_uln', band_low: 9, band_high: 50, color: '#eab070', ord: 4 },
  { key: 'TSH', title: '促甲状腺激素 (TSH)', category: 'immune_blood', unit: 'mIU/L', dec: 2, cat_type: 'lab_abs', band_low: 0.27, band_high: 4.2, color: '#2f9aa8', ord: 5 },
  { key: 'ANC', title: '中性粒细胞绝对值 (ANC)', category: 'immune_blood', unit: '10⁹/L', dec: 1, cat_type: 'lab_anc', band_low: 1.8, band_high: 6.3, color: '#6fc3cc', ord: 6 },
  { key: 'IRAE_GRADE', title: 'irAE 不良反应等级自评', category: 'irae_sun', unit: '级', dec: 0, cat_type: 'self_node', band_low: 0, band_high: 4, color: '#d0564f', ord: 7 },
  { key: 'SUN_PROTECT_SCORE', title: '光防护与皮肤自查执行评分', category: 'irae_sun', unit: '分', dec: 0, cat_type: 'self_node', band_low: 0, band_high: 10, color: '#d9a62e', ord: 8 },
];

export const METRIC_GROUPS_SEED = [
  { category: 'tumor_virus', title: '肿瘤与病毒标志', ord: 1 },
  { category: 'burden_liver', title: '负荷与肝酶', ord: 2 },
  { category: 'immune_blood', title: '免疫与血象', ord: 3 },
  { category: 'irae_sun', title: 'irAE 与光防护', ord: 4 },
];

export function hasDemoData(db) {
  const row = db.prepare('SELECT COUNT(*) AS c FROM subjects WHERE is_demo = 1').get();
  return Number(row?.c ?? 0) > 0;
}

export function seedDemoData(db) {
  const insMetric = db.prepare(`INSERT OR IGNORE INTO metric_defs
    (key, title, category, unit, dec, cat_type, band_low, band_high, color, ord)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  for (const m of METRIC_DEFS_SEED) {
    insMetric.run(m.key, m.title, m.category, m.unit, m.dec, m.cat_type, m.band_low, m.band_high, m.color, m.ord);
  }

  if (hasDemoData(db)) return { skipped: true, profiles: 0 };

  db.exec('BEGIN');
  try {
    const insSub = db.prepare(`INSERT INTO subjects
      (profile_key, name, age, meta, headline, action_plan, dash_keys, created_on, is_demo)
      VALUES (?,?,?,?,?,?,?,?,1)`);
    const insGroup = db.prepare(`INSERT INTO metric_group_titles (profile_key, category, title, ord) VALUES (?,?,?,?)`);
    const insSec = db.prepare(`INSERT INTO section_titles (profile_key, key, title, ord) VALUES (?,?,?,?)`);
    const insPath = db.prepare(`INSERT INTO mcc_pathology
      (profile_key, biopsy_date, histology_text, ck20_text, synaptophysin_text, chromogranin_text,
       ttf1_text, mcpyv_status_text, tumor_thickness_text, lvi_text, ajcc_record_text, ajcc_basis_text,
       other_markers_text, institution, is_private, created_on)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?)`);
    const insLesion = db.prepare(`INSERT INTO lesion_sites
      (profile_key, site_kind, body_site, noted_on, size_text, sun_exposed, note, is_private)
      VALUES (?,?,?,?,?,?,?,0)`);
    const insExcision = db.prepare(`INSERT INTO excision_records
      (profile_key, surgery_date, procedure_text, margin_cm_text, margin_path_text, reconstruction_text, hospital, note)
      VALUES (?,?,?,?,?,?,?,?)`);
    const insSlnb = db.prepare(`INSERT INTO slnb_surgery_records
      (profile_key, slnb_date, basin_text, nodes_removed, nodes_positive, result_text, tracer_text, hospital)
      VALUES (?,?,?,?,?,?,?,?)`);
    const insRt = db.prepare(`INSERT INTO radiation_courses
      (profile_key, target_kind, intent_text, site_text, start_date, end_date, total_dose_gy, fractions, done_fractions, technique_text, skin_reaction_text)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    const insImmuno = db.prepare(`INSERT INTO immunotherapy_cycles
      (profile_key, drug_text, cycle_no, cycle_date, dose_text, held, held_reason_text, hospital)
      VALUES (?,?,?,?,?,?,?,?)`);
    const insIrae = db.prepare(`INSERT INTO irae_events
      (profile_key, organ_kind, event_date, ctcae_recorded_level, description_text, handling_text, resolved_on, is_private)
      VALUES (?,?,?,?,?,?,?,?)`);
    const insSun = db.prepare(`INSERT INTO sun_protection_logs
      (profile_key, log_date, self_score, skin_check_done, note, is_private)
      VALUES (?,?,?,?,?,?)`);
    const insImmuneHist = db.prepare(`INSERT INTO immune_status_history
      (profile_key, background_kind, detail_text, start_date, is_private)
      VALUES (?,?,?,?,0)`);
    const insLab = db.prepare(`INSERT INTO lab_results
      (profile_key, metric_key, measured_on, value, value_text, unit, ref_low, ref_high,
       phase_code, method, org, report_id, is_private, note, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`);
    const insFeel = db.prepare(`INSERT INTO feelings_logs
      (profile_key, kind, noted_on, body, author, is_private) VALUES (?,?,?,?,?,?)`);
    const insPrep = db.prepare(`INSERT INTO visit_prep_items
      (profile_key, item_kind, title, detail, added_on, answered_on, doctor_reply, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    const insRep = db.prepare(`INSERT INTO reports
      (profile_key, report_key, title, kind, reported_on, source_state, key_finding, is_private, created_on)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    const insDoc = db.prepare(`INSERT INTO documents
      (profile_key, name, doc_type, doc_date, state, file_path, is_private, created_on)
      VALUES (?,?,?,?,?,?,0,?)`);
    const insMed = db.prepare(`INSERT INTO meds
      (profile_key, name, schedule_text, since_on, note, is_private) VALUES (?,?,?,?,?,0)`);
    const insFact = db.prepare(`INSERT INTO profile_facts
      (profile_key, fact_key, fact_value, fact_date, is_private, ver) VALUES (?,?,?,?,0,1)`);
    const insTrial = db.prepare(`INSERT INTO trials_matches
      (profile_key, record_id, nct_id, title, overall_status, phases_text, has_china_site,
       match_tier, confirmed_matched_cnt, confirmed_checked_cnt, unconfirmed_items, status_note, is_saved, user_note, updated_on)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);

    // ==========================================
    // 档案 A：赵建国（demo_a_zhao · 局限期辅助放疗）
    // ==========================================
    insSub.run('demo_a_zhao', '赵建国', 69,
      '69 岁 · 右前臂 · MCC · AJCC IIA（医生原文）· 辅助放疗中',
      '右前臂原发灶广泛切除+SLNB(0/2阴性)术后，正接受局部原发灶床辅助外照射放疗(已完成15/25次)',
      '完成辅助放疗后 4 周复诊，每 3 个月皮肤及淋巴结检查（医生原话）',
      JSON.stringify(['NSE', 'MCPYV_TITER', 'LDH', 'SUN_PROTECT_SCORE']),
      '2026-09-22');

    for (const g of METRIC_GROUPS_SEED) {
      insGroup.run('demo_a_zhao', g.category, g.title, g.ord);
    }
    const secA = [
      ['pathology', '病理与免疫组化诊断', 1],
      ['surgery_slnb', '原发灶切除与前哨淋巴结活检 (SLNB)', 2],
      ['radiation', '术后辅助放疗进程', 3],
      ['surveillance', '随访与光防护自查', 4],
    ];
    for (const s of secA) insSec.run('demo_a_zhao', s[0], s[1], s[2]);

    insPath.run('demo_a_zhao', '2026-07-06', '皮肤 Merkel 细胞癌，最大径 2.4 cm',
      '核旁点状阳性', '阳性', '阳性', '阴性', 'MCPyV LTAg 免疫组化阳性', '2.4 cm', '未见',
      'AJCC 第 8 版 IIA 期（pT2N0M0）', '病理及SLNB结果（pT2 cN0 cM0）', 'Ki-67阳性率约75%',
      '复旦大学附属肿瘤医院', '2026-07-10');

    insLesion.run('demo_a_zhao', 'primary', '右前臂伸侧', '2026-07-06', '2.4 cm', '是', '质硬暗红色结节');
    insExcision.run('demo_a_zhao', '2026-07-28', '广泛局部切除', '1.5 cm', '各切缘阴性', '局部直接拉拢缝合', '复旦大学附属肿瘤医院', '手术顺利');
    insSlnb.run('demo_a_zhao', '2026-07-28', '右腋窝', 2, 0, '0/2 未见转移', '核素+美蓝', '复旦大学附属肿瘤医院');

    insRt.run('demo_a_zhao', 'primary_bed', '辅助', '右前臂术区', '2026-09-01', '2026-10-09',
      50.0, 25, 15, 'IMRT', '轻度红斑（照录）');

    insImmuneHist.run('demo_a_zhao', 'aging_only', '无移植/CLL/HIV 记录，高龄', '2026-07-06');

    // 档案 A 单点化验指标
    insLab.run('demo_a_zhao', 'NSE', '2026-09-15', 12.4, '12.4', 'ng/mL', 0, 16.3, 'adjuvant_rt', '电化学发光法', '某三甲医院检验科', 'R20260915-01', 0, '辅助放疗第3周复查');
    insLab.run('demo_a_zhao', 'MCPYV_TITER', '2026-07-10', 1280, '1280', '滴度', 0, 10000, 'adjuvant_rt', 'AMERK 抗体', '某三甲医院检验科', 'R20260710-02', 0, '术前基线抗体滴度');
    insLab.run('demo_a_zhao', 'LDH', '2026-09-15', 186, '186', 'U/L', 120, 250, 'adjuvant_rt', '速率法', '某三甲医院检验科', 'R20260915-03', 0, '正常');
    insLab.run('demo_a_zhao', 'ALT', '2026-09-15', 24, '24', 'U/L', 9, 50, 'adjuvant_rt', '速率法', '某三甲医院检验科', 'R20260915-04', 0, '正常');
    insLab.run('demo_a_zhao', 'TSH', '2026-09-15', 2.40, '2.40', 'mIU/L', 0.27, 4.2, 'adjuvant_rt', '化学发光法', '某三甲医院检验科', 'R20260915-05', 0, '放疗期基线甲功');
    insLab.run('demo_a_zhao', 'ANC', '2026-09-15', 3.6, '3.6', '10⁹/L', 1.8, 6.3, 'adjuvant_rt', '血常规全血细胞分析', '某三甲医院检验科', 'R20260915-06', 0, '正常');
    insLab.run('demo_a_zhao', 'SUN_PROTECT_SCORE', '2026-09-15', 7, '7', '分', 0, 10, 'adjuvant_rt', '患者自评', '患者自记', 'SELF-01', 0, '自评执行良好');

    insSun.run('demo_a_zhao', '2026-09-15', 7, 1, '出门戴遮阳袖套和宽檐帽，未见新发皮损', 0);

    // 私密隔离样本
    insFeel.run('demo_a_zhao', 'feel', '2026-09-18', '放疗第二周总担心晚上睡不着，不想让女儿知道', '患者本人', 1);
    insFeel.run('demo_a_zhao', 'family', '2026-09-19', '女儿陪同放疗，接送时间已排好', '照护者', 0);

    insPrep.run('demo_a_zhao', 'question', '放疗后复查节奏', '放疗结束后第一次复查应该定在几周？需要做全身PET-CT还是局部超声？', '2026-09-20', null, null, 0, 1);
    insPrep.run('demo_a_zhao', 'question', '皮肤自查频率', '平时洗澡时自己检查皮肤和淋巴结，重点看哪些部位？多久查一次？', '2026-09-20', null, null, 0, 2);
    insPrep.run('demo_a_zhao', 'question', '腋窝淋巴结自查方法', '右侧腋窝切除活检过，如果自己摸到硬块要怎么区分是疤痕还是异常？', '2026-09-20', null, null, 0, 3);

    insRep.run('demo_a_zhao', 'REP-A-01', '右前臂广泛切除及右腋窝SLNB病理报告', 'pathology', '2026-07-30', 'structured', '皮肤MCC，最大径2.4cm，切缘阴性，腋窝前哨淋巴结0/2未见转移', 0, '2026-07-30');
    insDoc.run('demo_a_zhao', '20260730_病理报告单.pdf', 'pathology_report', '2026-07-30', 'parsed', 'documents/demo_a_zhao/20260730_pathology.pdf', '2026-07-30');
    insMed.run('demo_a_zhao', '重组人表皮生长因子凝胶', '局部涂抹 bid', '2026-09-10', '术区放疗野皮肤保护');
    insFact.run('demo_a_zhao', 'primary_site', '右前臂伸侧', '2026-07-06');
    insFact.run('demo_a_zhao', 'mcpyv_status', '阳性', '2026-07-10');

    // ==========================================
    // 档案 B：钱明远（demo_b_qian · 晚期免疫治疗随访）
    // ==========================================
    insSub.run('demo_b_qian', '钱明远', 74,
      '74 岁 · MCC 复发转移 · AJCC IV 期（医生原文）· PD-1 免疫治疗 14 个月',
      '左颞部MCC术后复发伴颈部淋巴结及肝多发转移，正接受帕博利珠单抗维持治疗第20周期(曾发2级皮疹与2级甲减irAE)',
      '每 3 周完成免疫治疗并评估甲功与肝酶，每 3 个月复查胸腹盆增强 CT 与脑 MRI',
      JSON.stringify(['NSE', 'LDH', 'TSH', 'IRAE_GRADE']),
      '2026-11-23');

    for (const g of METRIC_GROUPS_SEED) {
      insGroup.run('demo_b_qian', g.category, g.title, g.ord);
    }
    const secB = [
      ['pathology', '原发病理与转移分期', 1],
      ['immunotherapy', 'PD-1 免疫治疗周期流水', 2],
      ['irae_toxicity', '免疫相关不良反应 (irAE) 管理', 3],
      ['surveillance', '全身转移灶影像与指标监测', 4],
    ];
    for (const s of secB) insSec.run('demo_b_qian', s[0], s[1], s[2]);

    insPath.run('demo_b_qian', '2024-11-18', '皮肤 Merkel 细胞癌（左颞部）',
      '核旁点状阳性', '阳性', '阳性', '阴性', 'MCPyV LTAg 免疫组化阳性', '3.1 cm', '可见微血管癌栓',
      'AJCC 第 8 版 IV 期（复发后肝及远处淋巴结转移，医生原文）', '复发后PET-CT及肝活检', 'Ki-67阳性率约85%',
      '北京大学肿瘤医院', '2024-11-20');

    insLesion.run('demo_b_qian', 'primary', '左颞部', '2024-11-18', '3.1 cm', '是', '隆起浸润性紫红色结节');
    insLesion.run('demo_b_qian', 'distant', '肝脏多发转移灶', '2025-08-20', '2.8 cm', '否', 'PET-CT提示肝S4/S6低密度占位SUVmax 11.2');
    insLesion.run('demo_b_qian', 'nodal', '左颈部淋巴结', '2024-12-10', '1.8 cm', '否', 'II区淋巴结转移');

    insExcision.run('demo_b_qian', '2024-12-10', '广泛局部切除', '2.0 cm', '切缘距肿瘤 1.8 cm 阴性', '皮瓣转移修复', '北京大学肿瘤医院', '愈合良好');
    insSlnb.run('demo_b_qian', '2024-12-10', '左颈 Ⅱ 区', 3, 1, '1/3 见转移', '核素显像', '北京大学肿瘤医院');
    insRt.run('demo_b_qian', 'regional_nodal', '辅助', '左颞部原发灶床+左颈部引流区', '2025-01-20', '2025-03-05', 50.0, 25, 25, 'VMAT', '2级放射性皮炎，放疗后消退');

    insImmuneHist.run('demo_b_qian', 'transplant', '2016 年肾移植，他克莫司维持（合成背景）', '2016-04-12');

    // 免疫治疗周期（每3周帕博利珠单抗，共20周期）
    const immunoDates = [
      '2025-09-10', '2025-10-01', '2025-11-12', '2025-12-03', '2025-12-24',
      '2026-01-14', '2026-02-04', '2026-02-25', '2026-03-18', '2026-04-08',
      '2026-04-29', '2026-05-20', '2026-06-10', '2026-07-01', '2026-07-22',
      '2026-08-12', '2026-09-02', '2026-09-23', '2026-10-14', '2026-11-04'
    ];
    immunoDates.forEach((d, idx) => {
      const cycleNum = idx + 1;
      const isHeld = (cycleNum === 3);
      insImmuno.run('demo_b_qian', '帕博利珠单抗（合成）', cycleNum, d, '200 mg',
        isHeld ? 1 : 0,
        isHeld ? '皮疹，外用激素处理后推迟 1 周' : null,
        '北京大学肿瘤医院');
    });

    // irAE 不良事件
    insIrae.run('demo_b_qian', 'skin', '2025-11-12', 2, '躯干红色斑丘疹伴瘙痒', '外用激素；治疗推迟 1 周', '2025-12-10', 0);
    insIrae.run('demo_b_qian', 'thyroid', '2026-01-28', 2, '甲状腺炎后甲减期', '内分泌科会诊，开始甲状腺素替代（医嘱照录）', null, 0);

    // 档案 B 8 个关键化验时间点
    const b8Points = [
      { d: '2025-08-28', nse: 48.6, ldh: 412, alt: 27, tsh: 2.10, anc: 4.1, mcpyv: 5120, phase: 'baseline' },
      { d: '2025-10-08', nse: 31.2, ldh: 338, alt: 30, tsh: 1.90, anc: 3.8, mcpyv: null, phase: 'immunotherapy' },
      { d: '2025-12-03', nse: 19.8, ldh: 276, alt: 34, tsh: 0.04, anc: 3.5, mcpyv: 2560, phase: 'immunotherapy' },
      { d: '2026-01-28', nse: 15.4, ldh: 231, alt: 41, tsh: 11.80, anc: 3.2, mcpyv: null, phase: 'immunotherapy' },
      { d: '2026-03-25', nse: 14.1, ldh: 224, alt: 38, tsh: 5.60, anc: 3.6, mcpyv: 1280, phase: 'immunotherapy' },
      { d: '2026-05-20', nse: 17.9, ldh: 238, alt: 45, tsh: 3.20, anc: 3.9, mcpyv: null, phase: 'immunotherapy' },
      { d: '2026-08-12', nse: 22.6, ldh: 262, alt: 39, tsh: 2.80, anc: 3.4, mcpyv: 1280, phase: 'immunotherapy' },
      { d: '2026-10-28', nse: 16.8, ldh: 229, alt: 36, tsh: 3.00, anc: 3.7, mcpyv: 640,  phase: 'immunotherapy' },
    ];

    b8Points.forEach((pt, i) => {
      const repId = `REP-B-${String(i + 1).padStart(2, '0')}`;
      insLab.run('demo_b_qian', 'NSE', pt.d, pt.nse, String(pt.nse), 'ng/mL', 0, 16.3, pt.phase, '电化学发光法', '某三甲医院检验科', repId, 0, null);
      insLab.run('demo_b_qian', 'LDH', pt.d, pt.ldh, String(pt.ldh), 'U/L', 120, 250, pt.phase, '速率法', '某三甲医院检验科', repId, 0, null);
      insLab.run('demo_b_qian', 'ALT', pt.d, pt.alt, String(pt.alt), 'U/L', 9, 50, pt.phase, '速率法', '某三甲医院检验科', repId, 0, null);
      insLab.run('demo_b_qian', 'TSH', pt.d, pt.tsh, String(pt.tsh), 'mIU/L', 0.27, 4.2, pt.phase, '化学发光法', '某三甲医院检验科', repId, 0, null);
      insLab.run('demo_b_qian', 'ANC', pt.d, pt.anc, String(pt.anc), '10⁹/L', 1.8, 6.3, pt.phase, '血常规全血细胞分析', '某三甲医院检验科', repId, 0, null);
      if (pt.mcpyv !== null) {
        insLab.run('demo_b_qian', 'MCPYV_TITER', pt.d, pt.mcpyv, String(pt.mcpyv), '滴度', 0, 10000, pt.phase, 'AMERK 抗体', '某三甲医院检验科', repId, 0, null);
      }
    });

    // IRAE_GRADE 自评节点 (4个)
    const iraeGradeNodes = [
      { d: '2025-11-12', v: 2 },
      { d: '2025-12-03', v: 1 },
      { d: '2026-01-28', v: 2 },
      { d: '2026-05-20', v: 0 },
    ];
    iraeGradeNodes.forEach((n) => {
      insLab.run('demo_b_qian', 'IRAE_GRADE', n.d, n.v, String(n.v), '级', 0, 4, 'immunotherapy', '患者自评', '患者自记', 'SELF-IRAE', 0, 'irAE症状自评');
    });

    // SUN_PROTECT_SCORE 自评节点 (5个公开)
    const sunNodes = [
      { d: '2025-09-10', v: 5 },
      { d: '2025-12-03', v: 6 },
      { d: '2026-03-25', v: 8 },
      { d: '2026-08-12', v: 8 },
      { d: '2026-10-28', v: 9 },
    ];
    sunNodes.forEach((n) => {
      insLab.run('demo_b_qian', 'SUN_PROTECT_SCORE', n.d, n.v, String(n.v), '分', 0, 10, 'immunotherapy', '患者自评', '患者自记', 'SELF-SUN', 0, '光防护自查打分');
      insSun.run('demo_b_qian', n.d, n.v, 1, '日常防晒与头部物理遮阳', 0);
    });

    // 私密光防护行 (is_private = 1, 不进公开5节点, 不进一图秀)
    insSun.run('demo_b_qian', '2026-06-02', 4, 0, '戴帽子被邻居议论，不想外出', 1);

    // 私密感受
    insFeel.run('demo_b_qian', 'feel', '2026-01-30', '甲减症状出现时很害怕是不是又复发', '患者本人', 1);
    insFeel.run('demo_b_qian', 'feel', '2026-08-14', '等 8 月结果那周睡不好', '患者本人', 1);
    insFeel.run('demo_b_qian', 'family', '2026-09-01', '儿子请了年假陪诊', '照护者', 0);

    insPrep.run('demo_b_qian', 'question', '甲状腺素剂量复查时间', '目前左甲状腺素钠片每天一片，下次需要隔几周查TSH微调剂量？', '2026-11-20', null, null, 0, 1);
    insPrep.run('demo_b_qian', 'question', '皮疹复发处理', '如果身上再次出现斑丘疹瘙痒，是否立即外用尤卓尔，还是需要先暂停免疫治疗？', '2026-11-20', null, null, 0, 2);
    insPrep.run('demo_b_qian', 'question', '影像复查间隔', '肝脏转移灶缩小稳定后，腹部增强CT和MRI检查间隔可以延长到4个月吗？', '2026-11-20', null, null, 0, 3);
    insPrep.run('demo_b_qian', 'question', '免疫治疗疗程问题', '帕博利珠单抗目前已经使用满了14个月，满2年后一般是继续维持还是停药观察？', '2026-11-20', null, null, 0, 4);

    insRep.run('demo_b_qian', 'REP-B-01', '全身PET-CT复查报告', 'imaging', '2026-10-25', 'structured', '肝脏S4/S6病灶较前缩小稳定，未见新发代谢活跃灶', 0, '2026-10-25');
    insDoc.run('demo_b_qian', '20261025_PETCT报告.pdf', 'imaging_report', '2026-10-25', 'parsed', 'documents/demo_b_qian/20261025_petct.pdf', '2026-10-25');
    insMed.run('demo_b_qian', '帕博利珠单抗', '200mg ivgtt q3w', '2025-09-10', '系统免疫治疗维持');
    insMed.run('demo_b_qian', '左甲状腺素钠片', '50μg qd po 早饭前半小时', '2026-01-29', '治疗irAE甲减');
    insFact.run('demo_b_qian', 'primary_site', '左颞部', '2024-11-18');
    insFact.run('demo_b_qian', 'current_stage', 'AJCC IV期', '2025-08-28');

    // 播种从快照中匹配好的试验（三档，各取典型）
    const demoTrials = [
      {
        record_id: 'NCT03798639',
        nct_id: 'NCT03798639',
        title: 'Retifanlimab in Participants With Advanced Merkel Cell Carcinoma (POD1UM-201)',
        overall_status: 'ACTIVE_NOT_RECRUITING',
        phases_text: 'Phase 2',
        has_china_site: 0,
        match_tier: '优先核对',
        confirmed_matched_cnt: 3,
        confirmed_checked_cnt: 3,
        unconfirmed_items: '[]',
        status_note: '登记状态：ACTIVE_NOT_RECRUITING，未核实',
        is_saved: 1,
        user_note: '与钱明远病情阶段契合度高'
      },
      {
        record_id: 'NCT02584829',
        nct_id: 'NCT02584829',
        title: 'Avelumab in Metastatic Merkel Cell Carcinoma (JAVELIN Merkel 200)',
        overall_status: 'COMPLETED',
        phases_text: 'Phase 2',
        has_china_site: 0,
        match_tier: '可讨论',
        confirmed_matched_cnt: 2,
        confirmed_checked_cnt: 2,
        unconfirmed_items: '[]',
        status_note: '登记状态：COMPLETED，未核实',
        is_saved: 0,
        user_note: '已结题里程碑试验'
      },
      {
        record_id: 'NCT03712605',
        nct_id: 'NCT03712605',
        title: 'Ipilimumab and Nivolumab in Treating Patients With Rare Solid Tumors',
        overall_status: 'RECRUITING',
        phases_text: 'Phase 2',
        has_china_site: 0,
        match_tier: '暂不匹配',
        confirmed_matched_cnt: 1,
        confirmed_checked_cnt: 2,
        unconfirmed_items: '["双免疫耐受风险高"]',
        status_note: '登记状态：RECRUITING，未核实',
        is_saved: 0,
        user_note: '双免毒性风险较高'
      }
    ];

    for (const t of demoTrials) {
      insTrial.run('demo_b_qian', t.record_id, t.nct_id, t.title, t.overall_status, t.phases_text, t.has_china_site,
        t.match_tier, t.confirmed_matched_cnt, t.confirmed_checked_cnt, t.unconfirmed_items, t.status_note, t.is_saved, t.user_note, '2026-11-23');
    }

    db.exec('COMMIT');
    return { skipped: false, profiles: 2 };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
