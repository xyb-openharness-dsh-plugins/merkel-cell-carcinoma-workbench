/**
 * 领域服务（小默宝 MerkelPal · 默克尔细胞癌工作台）：
 * 数据根管理 → SQLite 持久化开库/迁移 → 合成档案播种 → CRUD 写入 → 临床试验 161 条快照检索与三档匹配 → MinerU 六部件。
 */
import { join, dirname } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openStore, closeStore, migrate } from './store.js';
import {
  resolveMineruToken, saveMineruToken, MINERU_TOKEN_URL, defaultTokenFile,
  importFiles, toCandidates, parseLocalText, extractWithMineru, describeMineruFailure,
} from './mineru.js';
import { extractObservationCandidates } from './extract.js';
import { seedDemoData, METRIC_GROUPS_SEED } from './demo.js';
import { readBootstrap, bootstrapForExit, readDerivedStatus } from './readmodels.js';
import { DB_FILE } from '../lib/identity.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const TRIALS_SNAPSHOT_PATH = join(HERE, '..', 'research', 'trials-snapshot.json');

let _cachedTrials = null;
function loadTrialsSnapshot() {
  if (_cachedTrials) return _cachedTrials;
  if (!existsSync(TRIALS_SNAPSHOT_PATH)) return { snapshotDate: '2026-11-23', stats: { recordCount: 0 }, trials: [] };
  try {
    _cachedTrials = JSON.parse(readFileSync(TRIALS_SNAPSHOT_PATH, 'utf8'));
    return _cachedTrials;
  } catch {
    return { snapshotDate: '2026-11-23', stats: { recordCount: 0 }, trials: [] };
  }
}

export class Workbench {
  constructor({ root, seedDemo = true, tokenFile = null } = {}) {
    if (typeof root !== 'string' || root.trim() === '') throw new Error('Workbench 需要 root（用户资料目录）');
    this.root = root;
    this.dbFile = join(root, DB_FILE);
    this.db = null;
    this.seedDemo = seedDemo;
    this.tokenFile = tokenFile;
  }

  open() {
    if (this.db) return this;
    this.db = openStore(this.dbFile);
    this.migrations = migrate(this.db);
    if (!this._rootApplied) {
      this._rootApplied = true;
      try {
        const row = this.db.prepare("SELECT value FROM app_setting WHERE key='data_root'").get();
        if (row?.value && row.value !== this.root && existsSync(row.value)) {
          closeStore(this.db);
          this.root = row.value;
          this.dbFile = join(this.root, DB_FILE);
          this.db = openStore(this.dbFile);
          this.migrations = migrate(this.db);
        }
      } catch { /* ignore */ }
    }
    this.seeded = this.seedDemo ? seedDemoData(this.db) : { skipped: true, profiles: 0 };
    return this;
  }

  close() {
    if (this.db) {
      closeStore(this.db);
      this.db = null;
    }
  }

  get dataRoot() { return this.root; }

  setDataRoot(nextRoot) {
    this.open();
    const dir = String(nextRoot || '').trim();
    if (!dir || dir === this.root) return this.root;
    const prevRoot = this.root;
    const prevFile = this.dbFile;
    closeStore(this.db);
    this.db = null;
    try {
      this.dbFile = join(dir, DB_FILE);
      this.db = openStore(this.dbFile);
      this.migrations = migrate(this.db);
      this.root = dir;
      this.db.prepare("INSERT INTO app_setting(key,value,updated_at) VALUES('data_root',?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at").run(dir);
      this.seeded = this.seedDemo ? seedDemoData(this.db) : { skipped: true, profiles: 0 };
      return this.root;
    } catch (error) {
      this.root = prevRoot;
      this.dbFile = prevFile;
      try { this.db = openStore(this.dbFile); } catch { this.db = null; }
      throw error;
    }
  }

  bootstrap(exit = 'full') {
    this.open();
    return exit === 'full' ? readBootstrap(this.db) : bootstrapForExit(this.db, exit);
  }

  derivedStatus(profileKey) {
    this.open();
    return readDerivedStatus(this.db, profileKey);
  }

  listSubjects() {
    this.open();
    return this.db.prepare('SELECT profile_key, name, age, meta, is_demo, created_on FROM subjects ORDER BY rowid DESC').all()
      .map((r) => ({ profileKey: r.profile_key, name: r.name, age: r.age, meta: r.meta, isDemo: !!r.is_demo, createdOn: r.created_on }));
  }

  createSubject({ name, age = null, meta = '', headline = '' } = {}) {
    this.open();
    const clean = String(name || '').trim();
    if (!clean) throw new Error('请填写档案名（可以是昵称）');
    if (clean.length > 40) throw new Error('档案名太长（≤40 字）');
    const key = 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    const today = new Date().toISOString().slice(0, 10);
    const dashKeys = JSON.stringify(['NSE', 'MCPYV_TITER', 'LDH', 'SUN_PROTECT_SCORE']);
    this.db.prepare('INSERT INTO subjects (profile_key, name, age, meta, headline, dash_keys, created_on, is_demo) VALUES (?,?,?,?,?,?,?,0)')
      .run(key, clean, age != null ? Number(age) : null, String(meta || '').trim() || '新建真实档案 · 待补病理与分期原文', String(headline || '').trim() || '新建档案，尚未录入治疗与化验记录', dashKeys, today);
    const insGroup = this.db.prepare('INSERT INTO metric_group_titles (profile_key, category, title, ord) VALUES (?,?,?,?)');
    for (const g of METRIC_GROUPS_SEED) insGroup.run(key, g.category, g.title, g.ord);
    return { profileKey: key, name: clean, isDemo: false, records: this.listSubjects() };
  }

  deleteSubject(profileKey) {
    this.open();
    const key = String(profileKey || '').trim();
    const sub = this.db.prepare('SELECT is_demo FROM subjects WHERE profile_key = ?').get(key);
    if (!sub || sub.is_demo === 1) {
      return { deleted: null, reason: '不存在或演示档案不可删除', records: this.listSubjects() };
    }
    const tables = [
      'lab_results', 'mcc_pathology', 'lesion_sites', 'excision_records', 'slnb_surgery_records',
      'radiation_courses', 'immunotherapy_cycles', 'irae_events', 'sun_protection_logs',
      'immune_status_history', 'feelings_logs', 'trials_matches', 'visit_prep_items',
      'reports', 'documents', 'meds', 'profile_facts', 'metric_group_titles', 'section_titles',
    ];
    this.db.exec('BEGIN');
    try {
      for (const t of tables) this.db.prepare(`DELETE FROM ${t} WHERE profile_key = ?`).run(key);
      const info = this.db.prepare('DELETE FROM subjects WHERE profile_key = ? AND is_demo = 0').run(key);
      this.db.exec('COMMIT');
      const changed = Number(info?.changes ?? 0);
      return { deleted: changed > 0 ? key : null, records: this.listSubjects() };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  addRecord({ kind, profileKey, payload = {}, private: isPrivate } = {}) {
    this.open();
    const cleanKey = String(profileKey || '').trim();
    if (!cleanKey) throw new Error('缺少 profileKey');
    const sub = this.db.prepare('SELECT profile_key FROM subjects WHERE profile_key = ?').get(cleanKey);
    if (!sub) throw new Error('档案不存在：' + cleanKey);
    const P = payload || {};
    const privDefault = (kind === 'feel' || kind === 'sun') ? (isPrivate === undefined ? 0 : (isPrivate ? 1 : 0)) : 0;
    const priv = isPrivate === undefined ? privDefault : (isPrivate ? 1 : 0);
    const today = new Date().toISOString().slice(0, 10);
    let info;

    if (kind === 'lab') {
      if (!P.date || P.value == null) throw new Error('化验日期与结果为必填项');
      const mdef = this.db.prepare('SELECT key, unit FROM metric_defs WHERE key = ? OR title = ?').get(String(P.metricKey || P.metric || ''), String(P.metric || P.metricKey || ''));
      if (!mdef) throw new Error('未知指标：' + (P.metricKey || P.metric));
      info = this.db.prepare(`INSERT INTO lab_results
        (profile_key, metric_key, measured_on, value, value_text, unit, ref_low, ref_high, phase_code, method, org, is_private, note, ver)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)`)
        .run(cleanKey, mdef.key, P.date, Number(P.value), P.valueText ?? null, P.unit || mdef.unit || null,
          P.refLow != null ? Number(P.refLow) : null, P.refHigh != null ? Number(P.refHigh) : null,
          P.phaseCode ?? 'followup', P.method ?? '手工录入', P.org ?? '本人自录', priv, P.note ?? null);
    } else if (kind === 'pathology') {
      if (!P.histologyText) throw new Error('病理报告原文为必填项');
      info = this.db.prepare(`INSERT INTO mcc_pathology
        (profile_key, biopsy_date, histology_text, ck20_text, synaptophysin_text, chromogranin_text,
         ttf1_text, mcpyv_status_text, tumor_thickness_text, lvi_text, ajcc_record_text, ajcc_basis_text,
         other_markers_text, institution, is_private, created_on)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(cleanKey, P.biopsyDate || today, P.histologyText, P.ck20Text ?? null, P.synaptophysinText ?? null,
          P.chromograninText ?? null, P.ttf1Text ?? null, P.mcpyvStatusText ?? null, P.tumorThicknessText ?? null,
          P.lviText ?? null, P.ajccRecordText ?? null, P.ajccBasisText ?? null, P.otherMarkersText ?? null,
          P.institution ?? '', priv, today);
    } else if (kind === 'lesion') {
      if (!P.bodySite) throw new Error('皮损部位为必填项');
      info = this.db.prepare(`INSERT INTO lesion_sites
        (profile_key, site_kind, body_site, noted_on, size_text, sun_exposed, note, is_private)
        VALUES (?,?,?,?,?,?,?,?)`)
        .run(cleanKey, P.siteKind || 'primary', P.bodySite, P.notedOn || today, P.sizeText ?? null, P.sunExposed ?? '未知', P.note ?? '', priv);
    } else if (kind === 'excision') {
      if (!P.procedureText) throw new Error('手术切除方式为必填项');
      info = this.db.prepare(`INSERT INTO excision_records
        (profile_key, surgery_date, procedure_text, margin_cm_text, margin_path_text, reconstruction_text, hospital, note)
        VALUES (?,?,?,?,?,?,?,?)`)
        .run(cleanKey, P.surgeryDate || today, P.procedureText, P.marginCmText ?? null, P.marginPathText ?? null, P.reconstructionText ?? null, P.hospital ?? '', P.note ?? '');
    } else if (kind === 'slnb') {
      if (!P.basinText) throw new Error('前哨淋巴引流区为必填项');
      info = this.db.prepare(`INSERT INTO slnb_surgery_records
        (profile_key, slnb_date, basin_text, nodes_removed, nodes_positive, result_text, tracer_text, hospital)
        VALUES (?,?,?,?,?,?,?,?)`)
        .run(cleanKey, P.slnbDate || today, P.basinText, P.nodesRemoved != null ? Number(P.nodesRemoved) : null,
          P.nodesPositive != null ? Number(P.nodesPositive) : null, P.resultText ?? '', P.tracerText ?? '', P.hospital ?? '');
    } else if (kind === 'radiation') {
      if (!P.targetKind) throw new Error('放疗靶区为必填项');
      info = this.db.prepare(`INSERT INTO radiation_courses
        (profile_key, target_kind, intent_text, site_text, start_date, end_date, total_dose_gy, fractions, done_fractions, technique_text, skin_reaction_text)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
        .run(cleanKey, P.targetKind, P.intentText ?? '辅助', P.siteText ?? '', P.startDate || today, P.endDate ?? null,
          P.totalDoseGy != null ? Number(P.totalDoseGy) : null, P.fractions != null ? Number(P.fractions) : null,
          P.doneFractions != null ? Number(P.doneFractions) : null, P.techniqueText ?? '', P.skinReactionText ?? '');
    } else if (kind === 'immunotherapy') {
      if (!P.drugText) throw new Error('免疫药物名称为必填项');
      info = this.db.prepare(`INSERT INTO immunotherapy_cycles
        (profile_key, drug_text, cycle_no, cycle_date, dose_text, held, held_reason_text, hospital)
        VALUES (?,?,?,?,?,?,?,?)`)
        .run(cleanKey, P.drugText, Number(P.cycleNo) || 1, P.cycleDate || today, P.doseText ?? '', P.held ? 1 : 0, P.heldReasonText ?? null, P.hospital ?? '');
    } else if (kind === 'irae') {
      if (!P.organKind || !P.eventDate) throw new Error('受累器官与发生日期为必填项');
      info = this.db.prepare(`INSERT INTO irae_events
        (profile_key, organ_kind, event_date, ctcae_recorded_level, description_text, handling_text, resolved_on, is_private)
        VALUES (?,?,?,?,?,?,?,?)`)
        .run(cleanKey, P.organKind, P.eventDate, P.ctcaeRecordedLevel != null ? Number(P.ctcaeRecordedLevel) : null,
          P.descriptionText ?? '', P.handlingText ?? '', P.resolvedOn ?? null, priv);
    } else if (kind === 'sun') {
      if (!P.logDate) throw new Error('记录日期为必填项');
      info = this.db.prepare(`INSERT INTO sun_protection_logs
        (profile_key, log_date, self_score, skin_check_done, note, is_private)
        VALUES (?,?,?,?,?,?)`)
        .run(cleanKey, P.logDate, P.selfScore != null ? Number(P.selfScore) : null, P.skinCheckDone ? 1 : 0, P.note ?? '', priv);
    } else if (kind === 'meds') {
      if (!P.name) throw new Error('药名为必填项');
      info = this.db.prepare('INSERT INTO meds (profile_key, name, schedule_text, since_on, note, is_private, ver) VALUES (?,?,?,?,?,?,1)')
        .run(cleanKey, P.name, P.scheduleText ?? null, P.sinceOn ?? null, P.note ?? null, priv);
    } else if (kind === 'q' || kind === 'visit_prep') {
      if (!P.title && !P.question) throw new Error('复诊事项或问题内容为必填项');
      info = this.db.prepare('INSERT INTO visit_prep_items (profile_key, item_kind, title, detail, added_on, is_private, ord, ver) VALUES (?,?,?,?,?,?,?,1)')
        .run(cleanKey, P.itemKind || 'question', P.title || P.question, P.detail ?? '', P.addedOn ?? today, priv, Number(P.ord) || 10);
    } else if (kind === 'report') {
      if (!P.title) throw new Error('报告名称为必填项');
      info = this.db.prepare('INSERT INTO reports (profile_key, title, kind, reported_on, source_state, key_finding, is_private, created_on, ver) VALUES (?,?,?,?,?,?,?,?,1)')
        .run(cleanKey, P.title, P.kind ?? '其他', P.reportedOn ?? today, P.sourceState ?? '原件已登记', P.keyFinding ?? null, priv, today);
    } else if (kind === 'feel' || kind === 'family') {
      if (!P.body) throw new Error('记录内容为必填项');
      info = this.db.prepare('INSERT INTO feelings_logs (profile_key, kind, noted_on, body, author, is_private, ver) VALUES (?,?,?,?,?,?,1)')
        .run(cleanKey, kind, P.notedOn ?? today, P.body, P.author ?? (kind === 'family' ? '家属' : '本人'), priv);
    } else if (kind === 'trial_save') {
      if (!P.recordId || !P.nctId || !P.title) throw new Error('试验编号与标题为必填项');
      info = this.db.prepare(`INSERT INTO trials_matches
        (profile_key, record_id, nct_id, title, overall_status, phases_text, has_china_site,
         match_tier, status_note, is_saved, user_note, updated_on)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(profile_key, record_id) DO UPDATE SET
         is_saved = excluded.is_saved, user_note = excluded.user_note, updated_on = excluded.updated_on`)
        .run(cleanKey, P.recordId, P.nctId, P.title, P.overallStatus ?? '', P.phasesText ?? '',
          P.hasChinaSite ? 1 : 0, P.matchTier ?? '可讨论', '登记状态，未核实',
          P.isSaved === false ? 0 : 1, P.userNote ?? '', today);
    } else {
      throw new Error('不支持的记录类型：' + kind);
    }
    return { ok: true, id: Number(info.lastInsertRowid), kind };
  }

  /** 35 号临床试验检索与三档分层匹配（真实接入 research/trials-snapshot.json 161 条） */
  trialMatch(keyword = '', { status = 'all', chinaOnly = false, studyType = 'all', limit = 40 } = {}) {
    const snap = loadTrialsSnapshot();
    const q = String(keyword || '').trim().toLowerCase();
    const all = Array.isArray(snap.trials) ? snap.trials : [];
    const filtered = all.filter((t) => {
      if (chinaOnly && !t.hasChinaSite) return false;
      if (status === 'recruiting' && !/^(RECRUITING|NOT_YET_RECRUITING|ENROLLING_BY_INVITATION)$/i.test(t.overallStatus || '')) return false;
      if (studyType !== 'all' && String(t.studyType || '').toUpperCase() !== studyType.toUpperCase()) return false;
      if (!q) return true;
      const hay = [t.nctId, t.title, ...(t.conditions || []), ...(t.interventions || []).map((x) => x.name || x), ...(t.countries || [])].join(' ').toLowerCase();
      return hay.includes(q);
    });
    const rows = filtered.slice(0, limit).map((t) => {
      const relevant = /merkel|mcc|neuroendocrine/i.test([t.title, ...(t.conditions || [])].join(' '));
      const recruiting = /^(RECRUITING|NOT_YET_RECRUITING|ENROLLING_BY_INVITATION)$/i.test(t.overallStatus || '');
      let tier = '信息不足待补';
      if (!relevant) tier = '暂不匹配';
      else if (recruiting && (t.hasChinaSite || /INTERVENTIONAL/i.test(t.studyType || ''))) tier = '优先核对';
      else tier = '可讨论';
      return {
        recordId: t.recordId || `ctgov:${t.nctId}`,
        nctId: t.nctId,
        title: t.title,
        overallStatus: t.overallStatus || 'UNKNOWN',
        studyType: t.studyType || '',
        phases: t.phases || [],
        hasChinaSite: !!t.hasChinaSite,
        countries: (t.countries || []).slice(0, 5),
        url: t.url || `https://clinicaltrials.gov/study/${t.nctId}`,
        matchTier: tier,
        statusNote: '登记状态，未核实；登记 ≠ 有效 ≠ 安全 ≠ 可入组',
      };
    });
    return {
      snapshotDate: snap.snapshotDate || '2026-11-23',
      totalInSnapshot: all.length,
      matchedCount: filtered.length,
      stats: snap.stats || { recordCount: all.length },
      records: rows,
      note: '实测快照来源 ClinicalTrials.gov API v2；待确认项按 0 计，不输出匹配指数或百分比。',
    };
  }

  mineruStatus() {
    const resolved = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile });
    return {
      tokenUrl: MINERU_TOKEN_URL,
      configured: !!resolved,
      source: resolved?.source ?? null,
      masked: resolved ? '****' + String(resolved.token).slice(-4) : null,
      tokenFile: resolved?.source === 'file' ? (this.tokenFile || defaultTokenFile()) : null,
      note: resolved
        ? (resolved.source === 'file'
          ? '已从本机密钥文件读取（0600 权限）；只显示后 4 位'
          : '来自环境变量 MINERU_TOKEN（兜底来源）；建议在设置页保存到本机密钥文件')
        : '未配置：设置页可手工填入并保存到本机密钥文件（.gitignore 已忽略）',
    };
  }

  saveMineruToken(input = {}) {
    const token = String(input?.token ?? input ?? '').trim();
    const result = saveMineruToken(token, { tokenFile: this.tokenFile });
    if (!result.saved) return { ok: false, error: result.reason === 'empty-token' ? 'Token 为空，未保存' : 'Token 过长，未保存' };
    const after = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile });
    return { ok: true, path: result.path, masked: after ? '****' + String(after.token).slice(-4) : null, note: '已保存到本机密钥文件（0600）' };
  }

  mineruImport({ profileKey, files } = {}) {
    this.open();
    const key = String(profileKey || '').trim();
    if (!key) throw new Error('缺少 profileKey');
    if (!this.db.prepare('SELECT 1 FROM subjects WHERE profile_key = ?').get(key)) throw new Error('档案不存在：' + key);
    const list = Array.isArray(files) ? files : [];
    const result = importFiles(list);
    const info = this.db.prepare('INSERT INTO import_batches (profile_key, imported_on, source_desc, status) VALUES (?,?,?,?)')
      .run(key, new Date().toISOString().slice(0, 10), `文件 ${list.length} 个（收 ${result.accepted.length} 拒 ${result.rejected.length}）`, result.accepted.length ? 'pending' : 'failed');
    return { ok: true, batchRowId: Number(info.lastInsertRowid), accepted: result.accepted, rejected: result.rejected };
  }

  mineruStoreCandidates(batchRowId, cands, channel) {
    const ins = this.db.prepare('INSERT INTO import_candidates (batch_id, target_table, payload, in_use, is_private) VALUES (?,?,?,0,0)');
    const out = [];
    for (const c of cands) {
      const payload = { ...c.payload, channel, confidence: c.confidence, sourceLocator: c.sourceLocator };
      const info = ins.run(batchRowId, 'lab_results', JSON.stringify(payload));
      out.push({ candidateId: Number(info.lastInsertRowid), ...payload });
    }
    return out;
  }

  mineruExtractLocal({ batchRowId, name, text, dateHint } = {}) {
    this.open();
    if (!batchRowId) throw new Error('缺少批次（先导入登记）');
    const source = String(text || '');
    if (!source.trim()) throw new Error('文本为空，不抽取');
    let cands = extractObservationCandidates(source, dateHint ?? null);
    if (!cands.length) {
      cands = toCandidates(parseLocalText(source, { dateHint: dateHint ?? null })).map((c) => ({
        sourceLocator: 'line:' + (c.matchedName ?? ''),
        confidence: 0.85,
        payload: {
          metricCode: c.code,
          matchedName: c.matchedName,
          value: c.value,
          valueText: String(c.value),
          date: c.date,
          unit: c.unit,
          refLow: null,
          refHigh: null,
        },
      }));
    }
    const stored = this.mineruStoreCandidates(batchRowId, cands, 'local-regex');
    return { ok: true, batchRowId, candidatesCount: stored.length, candidates: stored };
  }

  async mineruCloudExtract({ batchRowId, filePath } = {}) {
    this.open();
    const tokenInfo = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile });
    if (!tokenInfo) {
      return { ok: false, error: 'needsSetup', message: '未配置 MinerU Token：请在设置页保存 Token 或设置 MINERU_TOKEN 环境变量' };
    }
    try {
      const result = await extractWithMineru({ filePath, token: tokenInfo.token });
      return { ok: true, result };
    } catch (err) {
      return { ok: false, error: 'extractFailed', message: describeMineruFailure(err) };
    }
  }

  mineruVerify({ candidateId, inUse, edits = {} } = {}) {
    this.open();
    const cid = Number(candidateId);
    const row = this.db.prepare('SELECT * FROM import_candidates WHERE id = ?').get(cid);
    if (!row) throw new Error('候选不存在：' + cid);
    const current = JSON.parse(row.payload || '{}');
    const updated = { ...current, ...edits };
    this.db.prepare('UPDATE import_candidates SET in_use = ?, payload = ? WHERE id = ?')
      .run(inUse ? 1 : 0, JSON.stringify(updated), cid);
    return { ok: true, candidateId: cid, inUse: !!inUse, payload: updated };
  }
}
