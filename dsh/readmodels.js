/**
 * 读模型（小默宝 MerkelPal · 默克尔细胞癌工作台）：
 *   1. 将 SQLite 24 表还原成前端与 demo-data.js 同源结构；
 *   2. 严格实现三出口私密隔离合同 filterNonPrivate()：
 *      - 出口 1：看板摘要（buildDashboardSummary）
 *      - 出口 2：复诊/病历导出（buildExportBundle）
 *      - 出口 3：DSH 原生 AI 对话上下文（buildAgentContext）
 *      任何 is_private = 1 记录、以及私密光防护/私密感受，一律在三大出口中剥离。
 *   3. 所有裸 SELECT 均带 ORDER BY rowid。
 */

export const SNAPSHOT_TODAY = '2026-11-23';

export function filterNonPrivate(records) {
  if (!Array.isArray(records)) return [];
  return records.filter((item) => !(item && (item.is_private === 1 || item.isPrivate === true || item.private === true)));
}

export function readMetricDefs(db) {
  return db.prepare('SELECT * FROM metric_defs ORDER BY ord, rowid').all();
}

export function readMetricGroupTitles(db, profileKey) {
  return db.prepare('SELECT * FROM metric_group_titles WHERE profile_key = ? ORDER BY ord, rowid').all(profileKey);
}

export function readSectionTitles(db, profileKey) {
  return db.prepare('SELECT * FROM section_titles WHERE profile_key = ? ORDER BY ord, rowid').all(profileKey);
}

export function readSubject(db, pr) {
  const key = pr.profile_key;
  const metricDefs = readMetricDefs(db);
  const metricMap = Object.fromEntries(metricDefs.map((m) => [m.key, m]));
  const metricGroups = readMetricGroupTitles(db, key);

  const pathology = db.prepare('SELECT * FROM mcc_pathology WHERE profile_key = ? ORDER BY rowid').all(key).map((p) => ({
    id: p.id,
    biopsyDate: p.biopsy_date,
    histologyText: p.histology_text,
    ck20Text: p.ck20_text,
    synaptophysinText: p.synaptophysin_text,
    chromograninText: p.chromogranin_text,
    ttf1Text: p.ttf1_text,
    mcpyvStatusText: p.mcpyv_status_text,
    tumorThicknessText: p.tumor_thickness_text,
    lviText: p.lvi_text,
    ajccRecordText: p.ajcc_record_text,
    ajccBasisText: p.ajcc_basis_text,
    otherMarkersText: p.other_markers_text,
    institution: p.institution,
    private: !!p.is_private,
    is_private: p.is_private ? 1 : 0,
  }));

  const lesionSites = db.prepare('SELECT * FROM lesion_sites WHERE profile_key = ? ORDER BY rowid').all(key).map((l) => ({
    id: l.id,
    siteKind: l.site_kind,
    bodySite: l.body_site,
    notedOn: l.noted_on,
    sizeText: l.size_text,
    sunExposed: l.sun_exposed,
    note: l.note || '',
    private: !!l.is_private,
    is_private: l.is_private ? 1 : 0,
  }));

  const excisionRecords = db.prepare('SELECT * FROM excision_records WHERE profile_key = ? ORDER BY rowid').all(key).map((e) => ({
    id: e.id,
    surgeryDate: e.surgery_date,
    procedureText: e.procedure_text,
    marginCmText: e.margin_cm_text,
    marginPathText: e.margin_path_text,
    reconstructionText: e.reconstruction_text || '',
    hospital: e.hospital || '',
    note: e.note || '',
  }));

  const slnbSurgeryRecords = db.prepare('SELECT * FROM slnb_surgery_records WHERE profile_key = ? ORDER BY rowid').all(key).map((s) => ({
    id: s.id,
    slnbDate: s.slnb_date,
    basinText: s.basin_text,
    nodesRemoved: s.nodes_removed,
    nodesPositive: s.nodes_positive,
    resultText: s.result_text,
    tracerText: s.tracer_text || '',
    hospital: s.hospital || '',
  }));

  const radiationCourses = db.prepare('SELECT * FROM radiation_courses WHERE profile_key = ? ORDER BY rowid').all(key).map((r) => ({
    id: r.id,
    targetKind: r.target_kind,
    intentText: r.intent_text || '',
    siteText: r.site_text || '',
    startDate: r.start_date,
    endDate: r.end_date,
    totalDoseGy: r.total_dose_gy,
    fractions: r.fractions,
    doneFractions: r.done_fractions,
    techniqueText: r.technique_text || '',
    skinReactionText: r.skin_reaction_text || '',
  }));

  const immunotherapyCycles = db.prepare('SELECT * FROM immunotherapy_cycles WHERE profile_key = ? ORDER BY cycle_no, rowid').all(key).map((c) => ({
    id: c.id,
    drugText: c.drug_text,
    cycleNo: c.cycle_no,
    cycleDate: c.cycle_date,
    doseText: c.dose_text || '',
    held: c.held === 1,
    heldReasonText: c.held_reason_text || '',
    hospital: c.hospital || '',
  }));

  const iraeEvents = db.prepare('SELECT * FROM irae_events WHERE profile_key = ? ORDER BY event_date DESC, rowid DESC').all(key).map((ev) => ({
    id: ev.id,
    organKind: ev.organ_kind,
    eventDate: ev.event_date,
    ctcaeRecordedLevel: ev.ctcae_recorded_level,
    descriptionText: ev.description_text || '',
    handlingText: ev.handling_text || '',
    resolvedOn: ev.resolved_on,
    private: !!ev.is_private,
    is_private: ev.is_private ? 1 : 0,
  }));

  const sunProtectionLogs = db.prepare('SELECT * FROM sun_protection_logs WHERE profile_key = ? ORDER BY log_date DESC, rowid DESC').all(key).map((s) => ({
    id: s.id,
    logDate: s.log_date,
    selfScore: s.self_score,
    skinCheckDone: s.skin_check_done === 1,
    note: s.note || '',
    private: !!s.is_private,
    is_private: s.is_private ? 1 : 0,
  }));

  const immuneStatusHistory = db.prepare('SELECT * FROM immune_status_history WHERE profile_key = ? ORDER BY rowid').all(key).map((im) => ({
    id: im.id,
    backgroundKind: im.background_kind,
    detailText: im.detail_text || '',
    startDate: im.start_date,
    endDate: im.end_date,
    private: !!im.is_private,
    is_private: im.is_private ? 1 : 0,
  }));

  const labs = db.prepare('SELECT * FROM lab_results WHERE profile_key = ? ORDER BY measured_on, rowid').all(key).map((l) => ({
    id: l.id,
    metricKey: l.metric_key,
    metric: metricMap[l.metric_key]?.title || l.metric_key,
    date: l.measured_on ?? null,
    value: l.value,
    valueText: l.value_text ?? null,
    unit: l.unit || metricMap[l.metric_key]?.unit || '',
    refLow: l.ref_low,
    refHigh: l.ref_high,
    phaseCode: l.phase_code || '',
    method: l.method || '',
    org: l.org || '',
    reportId: l.report_id ?? null,
    note: l.note || '',
    private: !!l.is_private,
    is_private: l.is_private ? 1 : 0,
  }));

  const feelRows = db.prepare('SELECT * FROM feelings_logs WHERE profile_key = ? ORDER BY noted_on DESC, rowid DESC').all(key);
  const feelings = feelRows.map((f) => ({
    id: f.id,
    kind: f.kind,
    date: f.noted_on,
    body: f.body,
    author: f.author || '',
    private: !!f.is_private,
    is_private: f.is_private ? 1 : 0,
  }));

  const visitPrepItems = db.prepare('SELECT * FROM visit_prep_items WHERE profile_key = ? ORDER BY ord, rowid').all(key).map((q) => ({
    id: q.id,
    itemKind: q.item_kind,
    title: q.title,
    detail: q.detail || '',
    addedOn: q.added_on ?? null,
    answeredOn: q.answered_on ?? null,
    doctorReply: q.doctor_reply ?? null,
    private: !!q.is_private,
    is_private: q.is_private ? 1 : 0,
    ord: q.ord || 0,
  }));

  const reports = db.prepare('SELECT * FROM reports WHERE profile_key = ? ORDER BY reported_on DESC, rowid DESC').all(key).map((r) => ({
    id: r.id,
    reportKey: r.report_key || `rep-${r.id}`,
    title: r.title,
    kind: r.kind || '',
    date: r.reported_on ?? null,
    sourceState: r.source_state || '',
    keyFinding: r.key_finding || '',
    private: !!r.is_private,
    is_private: r.is_private ? 1 : 0,
  }));

  const documents = db.prepare('SELECT * FROM documents WHERE profile_key = ? ORDER BY doc_date DESC, rowid DESC').all(key).map((d) => ({
    id: d.id,
    name: d.name,
    docType: d.doc_type || '',
    date: d.doc_date ?? null,
    state: d.state || '',
    filePath: d.file_path || '',
    private: !!d.is_private,
    is_private: d.is_private ? 1 : 0,
  }));

  const meds = db.prepare('SELECT * FROM meds WHERE profile_key = ? ORDER BY rowid').all(key).map((m) => ({
    id: m.id,
    name: m.name,
    scheduleText: m.schedule_text || '',
    sinceOn: m.since_on ?? null,
    note: m.note || '',
    private: !!m.is_private,
    is_private: m.is_private ? 1 : 0,
  }));

  const facts = {};
  for (const f of db.prepare('SELECT * FROM profile_facts WHERE profile_key = ? ORDER BY rowid').all(key)) {
    facts[f.fact_key] = f.fact_value;
  }

  const savedTrials = db.prepare('SELECT * FROM trials_matches WHERE profile_key = ? ORDER BY rowid').all(key).map((t) => ({
    id: t.id,
    recordId: t.record_id,
    nctId: t.nct_id,
    title: t.title,
    overallStatus: t.overall_status || '',
    phasesText: t.phases_text || '',
    hasChinaSite: !!t.has_china_site,
    matchTier: t.match_tier || '信息不足待补',
    confirmedMatchedCnt: t.confirmed_matched_cnt ?? 0,
    confirmedCheckedCnt: t.confirmed_checked_cnt ?? 0,
    unconfirmedItems: (() => { try { return JSON.parse(t.unconfirmed_items || '[]'); } catch { return []; } })(),
    statusNote: t.status_note || '登记状态，未核实',
    isSaved: !!t.is_saved,
    userNote: t.user_note || '',
    updatedOn: t.updated_on ?? null,
  }));

  let dashKeys = ['NSE', 'MCPYV_TITER', 'LDH', 'ALT'];
  try {
    const parsed = JSON.parse(pr.dash_keys || '[]');
    if (Array.isArray(parsed) && parsed.length) dashKeys = parsed;
  } catch { /* fallback */ }

  return {
    id: key,
    profileKey: key,
    name: pr.name || '',
    age: pr.age ?? null,
    meta: pr.meta || '',
    tag: pr.meta || '',
    headline: pr.headline || '',
    actionPlan: pr.action_plan ?? null,
    dashKeys,
    createdOn: pr.created_on ?? null,
    isDemo: !!pr.is_demo,
    facts,
    metricDefs,
    metricGroups,
    pathology,
    lesionSites,
    excisionRecords,
    slnbSurgeryRecords,
    radiationCourses,
    immunotherapyCycles,
    iraeEvents,
    sunProtectionLogs,
    immuneStatusHistory,
    labs,
    feelings,
    visitPrepItems,
    reports,
    documents,
    meds,
    savedTrials,
  };
}

export function readBootstrap(db) {
  const rows = db.prepare('SELECT * FROM subjects ORDER BY rowid').all();
  return {
    TODAY: SNAPSHOT_TODAY,
    metricDefs: readMetricDefs(db),
    profiles: rows.map((pr) => readSubject(db, pr)),
  };
}

/** 出口 1：看板摘要（严格剔除 is_private = 1 记录，包括私密光防护与私密感受） */
export function buildDashboardSummary(profile) {
  const publicLabs = filterNonPrivate(profile.labs);
  const publicFeelings = filterNonPrivate(profile.feelings);
  const publicIrae = filterNonPrivate(profile.iraeEvents);
  const publicSun = filterNonPrivate(profile.sunProtectionLogs);
  const publicTop3 = filterNonPrivate(profile.visitPrepItems).filter((i) => i.itemKind === 'top3');
  const latestByKey = (k) => {
    const arr = publicLabs.filter((l) => l.metricKey === k);
    return arr.length ? arr[arr.length - 1] : null;
  };
  return {
    profileKey: profile.id,
    name: profile.name,
    meta: profile.meta,
    headline: profile.headline,
    actionPlan: profile.actionPlan,
    latestMetrics: Object.fromEntries((profile.dashKeys || []).map((k) => [k, latestByKey(k)])),
    publicFeelings,
    publicIrae,
    publicSun,
    top3: publicTop3,
    isolatedPrivateCount:
      (profile.labs?.length || 0) - publicLabs.length +
      (profile.feelings?.length || 0) - publicFeelings.length +
      (profile.sunProtectionLogs?.length || 0) - publicSun.length,
  };
}

/** 出口 2：复诊一页纸/病历导出包（默认剔除全部 is_private = 1 记录） */
export function buildExportBundle(profile) {
  return {
    exportedAt: SNAPSHOT_TODAY,
    privacyNotice: '已按隐私设置隔离私密记录（is_private=1 条目不进入导出）',
    profileKey: profile.id,
    name: profile.name,
    meta: profile.meta,
    headline: profile.headline,
    actionPlan: profile.actionPlan,
    facts: profile.facts,
    pathology: filterNonPrivate(profile.pathology),
    lesionSites: filterNonPrivate(profile.lesionSites),
    excisionRecords: profile.excisionRecords,
    slnbSurgeryRecords: profile.slnbSurgeryRecords,
    radiationCourses: profile.radiationCourses,
    immunotherapyCycles: profile.immunotherapyCycles,
    iraeEvents: filterNonPrivate(profile.iraeEvents),
    sunProtectionLogs: filterNonPrivate(profile.sunProtectionLogs),
    immuneStatusHistory: filterNonPrivate(profile.immuneStatusHistory),
    labs: filterNonPrivate(profile.labs),
    feelings: filterNonPrivate(profile.feelings),
    visitPrepItems: filterNonPrivate(profile.visitPrepItems),
    reports: filterNonPrivate(profile.reports),
    meds: filterNonPrivate(profile.meds),
  };
}

/** 出口 3：传给 DSH 原生右侧 AI 面板的病历上下文（强制运行 filterNonPrivate） */
export function buildAgentContext(profile) {
  const bundle = buildExportBundle(profile);
  return {
    workbench: '小默宝 MerkelPal · 默克尔细胞癌工作台',
    boundary: '仅回顾，不解读；解读归医生；已隔离全部私密记录',
    subject: { name: bundle.name, meta: bundle.meta, headline: bundle.headline, actionPlan: bundle.actionPlan },
    pathology: bundle.pathology.map((p) => ({
      biopsyDate: p.biopsyDate,
      histologyText: p.histologyText,
      ck20Text: p.ck20Text,
      mcpyvStatusText: p.mcpyvStatusText,
      ajccRecordText: p.ajccRecordText,
    })),
    treatmentSummary: {
      excision: bundle.excisionRecords.map((e) => `${e.procedureText} (切缘 ${e.marginCmText})`),
      slnb: bundle.slnbSurgeryRecords.map((s) => `${s.basinText} SLNB (${s.resultText})`),
      radiation: bundle.radiationCourses.map((r) => `${r.targetKind} ${r.totalDoseGy}Gy/${r.fractions}f`),
      immunotherapy: bundle.immunotherapyCycles.map((c) => `${c.drugText} C${c.cycleNo} ${c.cycleDate}${c.held ? ' [暂停]' : ''}`),
    },
    recentLabs: bundle.labs.slice(-10).map((l) => ({
      metricKey: l.metricKey, date: l.date, value: l.value, unit: l.unit, refHigh: l.refHigh,
    })),
    iraeEvents: bundle.iraeEvents.map((t) => ({
      date: t.eventDate, organKind: t.organKind, ctcaeRecordedLevel: t.ctcaeRecordedLevel, handling: t.handlingText,
    })),
    visitQuestions: bundle.visitPrepItems.filter((q) => q.itemKind === 'top3' || q.itemKind === 'question').map((q) => q.title),
  };
}

/** 按出口返回 bootstrap（dashboard / export / ai 均过滤对应私密内容） */
export function bootstrapForExit(db, exit = 'full') {
  const full = readBootstrap(db);
  if (exit === 'export') {
    return { TODAY: full.TODAY, profiles: full.profiles.map((p) => buildExportBundle(p)) };
  }
  if (exit === 'ai') {
    return { TODAY: full.TODAY, profiles: full.profiles.map((p) => buildAgentContext(p)) };
  }
  if (exit === 'dashboard') {
    return { TODAY: full.TODAY, profiles: full.profiles.map((p) => buildDashboardSummary(p)) };
  }
  return full;
}

/** 计算客观派生状态（读时计算，不落库；不作诊断/复发结论） */
export function readDerivedStatus(db, profileKey) {
  const pr = db.prepare('SELECT * FROM subjects WHERE profile_key = ?').get(profileKey);
  if (!pr) return null;
  const sub = readSubject(db, pr);
  const publicLabs = filterNonPrivate(sub.labs);
  const latestOf = (k) => {
    const arr = publicLabs.filter((l) => l.metricKey === k);
    return arr.length ? arr[arr.length - 1] : null;
  };

  const nse = latestOf('NSE');
  const ldh = latestOf('LDH');
  const alt = latestOf('ALT');
  const tsh = latestOf('TSH');
  const anc = latestOf('ANC');
  const mcpyv = latestOf('MCPYV_TITER');

  const ldhRatio = ldh && ldh.refHigh ? Number((ldh.value / ldh.refHigh).toFixed(2)) : null;
  const altRatio = alt && alt.refHigh ? Number((alt.value / alt.refHigh).toFixed(2)) : null;

  return {
    latestNse: nse ? { value: nse.value, unit: nse.unit, date: nse.date } : null,
    latestMcpyv: mcpyv ? { value: mcpyv.value, unit: mcpyv.unit, date: mcpyv.date } : null,
    latestLdh: ldh ? { value: ldh.value, unit: ldh.unit, refHigh: ldh.refHigh, ulnRatio: ldhRatio, needsUln: ldh.refHigh == null } : null,
    latestAlt: alt ? { value: alt.value, unit: alt.unit, refHigh: alt.refHigh, ulnRatio: altRatio, needsUln: alt.refHigh == null } : null,
    latestTsh: tsh ? { value: tsh.value, unit: tsh.unit, date: tsh.date } : null,
    latestAnc: anc ? { value: anc.value, unit: anc.unit, date: anc.date } : null,
    activeIraeCount: sub.iraeEvents.filter((ev) => !ev.resolvedOn).length,
    privateRecordCount:
      sub.labs.filter((x) => x.is_private === 1).length +
      sub.sunProtectionLogs.filter((x) => x.is_private === 1).length +
      sub.feelings.filter((x) => x.is_private === 1).length,
  };
}
