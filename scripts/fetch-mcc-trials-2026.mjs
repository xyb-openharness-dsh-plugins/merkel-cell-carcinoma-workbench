#!/usr/bin/env node
/**
 * fetch-mcc-trials-2026.mjs — 默克尔细胞癌（Merkel Cell Carcinoma · 小默宝 MerkelPal · NCCN #44 / 罕见病 #19）2026 临床试验实采脚本
 *
 * 数据来源：ClinicalTrials.gov API v2 (https://clinicaltrials.gov/api/v2/studies)
 * 产出文件：
 *   1. research/trials-snapshot.json — 含抓取日期、来源、查询口径及全量结构化试验列表（供原型与后端匹配读取）
 *   2. research/mcc/manifest.json — 门禁校验清单（SHA-256、recordCount、dbCount、sourceStatusRows）
 *   3. research/mcc/trials-2026.jsonl — 符合 check-trial-snapshot.mjs 字段契约的 JSONL 快照
 *   4. research/mcc/mcc_trials_2026.sqlite — 符合 check-trial-snapshot.mjs 的 SQLite 数据库
 *   5. research/mcc/README.md — 快照来源与诚实声明
 *
 * 用法：
 *   node scripts/fetch-mcc-trials-2026.mjs
 *   node scripts/fetch-mcc-trials-2026.mjs --dry-run
 */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const RESEARCH_DIR = join(ROOT, 'research');
const SNAPSHOT_JSON_PATH = join(RESEARCH_DIR, 'trials-snapshot.json');
const OUT_DIR = join(RESEARCH_DIR, 'mcc');
const DRY = process.argv.includes('--dry-run');

const API_BASE = 'https://clinicaltrials.gov/api/v2/studies';
const RETRIEVED_AT = new Date().toISOString();
const SNAPSHOT_DATE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const QUERIES = [
  { param: 'query.cond', keyword: 'merkel cell carcinoma', note: '默克尔细胞癌英文标准疾病检索' },
  { param: 'query.cond', keyword: 'merkel cell cancer', note: '默克尔细胞癌别称补充检索' },
];

const PAGE_SIZE = 100;
const MAX_PAGES_PER_QUERY = 10;

const sha256File = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      accept: 'application/json',
      'user-agent': 'merkel-cell-carcinoma-workbench/0.1.0 (ClinicalTrials.gov API v2 snapshot)',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
  }
  return res.json();
}

async function fetchQueryAll(q) {
  const studies = [];
  let pageToken = null;
  let totalCount = null;
  let pages = 0;

  while (pages < MAX_PAGES_PER_QUERY) {
    const u = new URL(API_BASE);
    u.searchParams.set(q.param, q.keyword);
    u.searchParams.set('pageSize', String(PAGE_SIZE));
    u.searchParams.set('countTotal', 'true');
    if (pageToken) u.searchParams.set('pageToken', pageToken);

    const data = await fetchJson(u.toString());
    if (totalCount === null && typeof data.totalCount === 'number') {
      totalCount = data.totalCount;
    }
    const batch = Array.isArray(data.studies) ? data.studies : [];
    studies.push(...batch);
    pages += 1;

    if (!data.nextPageToken || batch.length === 0) break;
    pageToken = data.nextPageToken;
  }

  return { studies, totalCount: totalCount ?? studies.length, pages };
}

function normalizeStudy(raw) {
  const ps = raw.protocolSection ?? {};
  const idMod = ps.identificationModule ?? {};
  const statusMod = ps.statusModule ?? {};
  const sponsorMod = ps.sponsorCollaboratorsModule ?? {};
  const designMod = ps.designModule ?? {};
  const condMod = ps.conditionsModule ?? {};
  const armsMod = ps.armsInterventionsModule ?? {};
  const eligMod = ps.eligibilityModule ?? {};
  const locMod = ps.contactsLocationsModule ?? {};
  const descMod = ps.descriptionModule ?? {};
  const outMod = ps.outcomesModule ?? {};

  const nctId = String(idMod.nctId || '').trim();
  const recordId = `ctgov:${nctId}`;
  const title = idMod.officialTitle || idMod.briefTitle || nctId;
  const briefTitle = idMod.briefTitle || title;

  const locations = Array.isArray(locMod.locations) ? locMod.locations : [];
  const countries = [...new Set(locations.map((l) => l.country).filter(Boolean))];
  const chinaCities = [...new Set(
    locations
      .filter((l) => /china/i.test(l.country || ''))
      .map((l) => l.city || l.state || 'China')
  )];

  const secondaryIds = Array.isArray(idMod.secondaryIdInfos) ? idMod.secondaryIdInfos : [];
  const registryNumbers = [
    { registry: 'NCT', value: nctId },
    ...secondaryIds
      .filter((s) => s && s.id)
      .map((s) => ({ registry: s.type || 'OTHER', value: String(s.id) })),
  ];

  const interventions = (Array.isArray(armsMod.interventions) ? armsMod.interventions : []).map((iv) => ({
    type: iv.type ?? null,
    name: iv.name ?? null,
  }));

  const sponsor = sponsorMod.leadSponsor
    ? { name: sponsorMod.leadSponsor.name ?? null, class: sponsorMod.leadSponsor.class ?? null }
    : null;

  const dates = {
    start: statusMod.startDateStruct?.date ?? null,
    primaryCompletion: statusMod.primaryCompletionDateStruct?.date ?? null,
    completion: statusMod.completionDateStruct?.date ?? null,
    firstPosted: statusMod.studyFirstPostDateStruct?.date ?? null,
    lastUpdated: statusMod.lastUpdatePostDateStruct?.date ?? null,
  };

  return {
    // check-trial-snapshot.mjs 必需字段
    recordId,
    mergedSources: [recordId],
    sourceId: 'ctgov',
    title,
    studyType: designMod.studyType ?? null,
    sponsor,
    registryNumbers,
    dates,
    sourceUrl: `https://clinicaltrials.gov/study/${nctId}`,
    retrievedAt: RETRIEVED_AT,
    statusNote: '登记状态，未核实',
    snapshotDate: SNAPSHOT_DATE,

    // 供前端匹配与详情展示的结构化临床字段
    nctId,
    briefTitle,
    officialTitle: idMod.officialTitle ?? null,
    overallStatus: statusMod.overallStatus ?? null,
    phases: Array.isArray(designMod.phases) ? designMod.phases : [],
    conditions: Array.isArray(condMod.conditions) ? condMod.conditions : [],
    keywords: Array.isArray(condMod.keywords) ? condMod.keywords : [],
    interventions,
    briefSummary: descMod.briefSummary ?? null,
    sex: eligMod.sex ?? null,
    minimumAge: eligMod.minimumAge ?? null,
    maximumAge: eligMod.maximumAge ?? null,
    eligibilityCriteria: eligMod.eligibilityCriteria ?? null,
    countries,
    hasChinaSite: chinaCities.length > 0,
    chinaCities,
    primaryOutcomes: (Array.isArray(outMod.primaryOutcomes) ? outMod.primaryOutcomes : [])
      .slice(0, 3)
      .map((o) => o.measure)
      .filter(Boolean),
  };
}

function isDirectlyRelevant(rec) {
  const hay = [
    rec.title,
    rec.briefTitle,
    ...(rec.conditions || []),
    ...(rec.keywords || []),
  ].join(' ');
  return /merkel|默克尔/i.test(hay);
}

async function main() {
  if (DRY) {
    console.log('[dry-run] 计划查询：', JSON.stringify({ API_BASE, QUERIES, PAGE_SIZE, SNAPSHOT_DATE }, null, 2));
    return;
  }

  mkdirSync(RESEARCH_DIR, { recursive: true });
  mkdirSync(OUT_DIR, { recursive: true });

  const byNct = new Map();
  const perQuery = [];

  for (const q of QUERIES) {
    process.stdout.write(`正在检索 ClinicalTrials.gov v2 (${q.param}=${q.keyword}) … `);
    try {
      const { studies, totalCount, pages } = await fetchQueryAll(q);
      let newAdded = 0;
      for (const st of studies) {
        const norm = normalizeStudy(st);
        if (!norm.nctId) continue;
        if (!byNct.has(norm.nctId)) {
          byNct.set(norm.nctId, { ...norm, matchedQueries: [q.keyword] });
          newAdded += 1;
        } else {
          const existing = byNct.get(norm.nctId);
          if (!existing.matchedQueries.includes(q.keyword)) existing.matchedQueries.push(q.keyword);
        }
      }
      perQuery.push({
        query: q.keyword,
        param: q.param,
        note: q.note,
        sourceId: 'ctgov',
        state: 'OK',
        reasonCode: null,
        totalRecords: totalCount,
        fetchedRecords: studies.length,
        pages,
      });
      console.log(`返回 ${studies.length}/${totalCount} 条（新增 ${newAdded} 条）`);
    } catch (err) {
      perQuery.push({
        query: q.keyword,
        param: q.param,
        note: q.note,
        sourceId: 'ctgov',
        state: 'ERROR',
        reasonCode: String(err.message).slice(0, 120),
        totalRecords: 0,
        fetchedRecords: 0,
        pages: 0,
      });
      console.log(`失败：${err.message}`);
    }
  }

  const allRecords = [...byNct.values()].sort((a, b) => a.recordId.localeCompare(b.recordId));
  if (allRecords.length === 0) {
    console.error('✗ 未抓取到任何临床试验记录，请检查网络或 API 状态');
    process.exit(1);
  }

  const relevantRecords = allRecords.filter(isDirectlyRelevant);
  const recruitingCount = allRecords.filter((r) =>
    ['RECRUITING', 'NOT_YET_RECRUITING', 'ENROLLING_BY_INVITATION'].includes(r.overallStatus)
  ).length;
  const chinaSiteCount = allRecords.filter((r) => r.hasChinaSite).length;
  const interventionalCount = allRecords.filter((r) => r.studyType === 'INTERVENTIONAL').length;

  // 1. 写入 research/trials-snapshot.json
  const snapshotPayload = {
    topic: 'merkel cell carcinoma',
    diseaseZh: '默克尔细胞癌',
    diseaseEn: 'Merkel Cell Carcinoma',
    catalogNo: 'NCCN #44 / 罕见病 #19',
    snapshotDate: SNAPSHOT_DATE,
    retrievedAt: RETRIEVED_AT,
    source: 'ClinicalTrials.gov API v2',
    apiEndpoint: API_BASE,
    statusNote: '登记状态，未核实',
    honesty: {
      statusWording: '登记 ≠ 有效 ≠ 安全 ≠ 可入组；试验状态源自登记快照，就诊前须由主治团队核实入排标准',
      registryCoverage: '本次快照仅直接调用 ClinicalTrials.gov API v2；中国本土试验（ChiCTR/CDE）需额外补充登记核查',
      mergeRule: '按 NCT 登记号唯一去重合并',
    },
    queries: perQuery,
    stats: {
      recordCount: allRecords.length,
      relevantCount: relevantRecords.length,
      interventionalCount,
      recruitingOrPlannedCount: recruitingCount,
      chinaSiteCount,
    },
    trials: allRecords,
  };
  writeFileSync(SNAPSHOT_JSON_PATH, JSON.stringify(snapshotPayload, null, 2));

  // 2. 写入 research/mcc/trials-2026.jsonl（仅保留 check-trial-snapshot.mjs 校验的 12 个对齐字段）
  const jsonlRows = allRecords.map((r) => ({
    recordId: r.recordId,
    mergedSources: r.mergedSources,
    sourceId: r.sourceId,
    title: r.title,
    studyType: r.studyType,
    sponsor: r.sponsor,
    registryNumbers: r.registryNumbers,
    dates: r.dates,
    sourceUrl: r.sourceUrl,
    retrievedAt: r.retrievedAt,
    statusNote: r.statusNote,
    snapshotDate: r.snapshotDate,
  }));
  const jsonlPath = join(OUT_DIR, 'trials-2026.jsonl');
  writeFileSync(jsonlPath, jsonlRows.map((row) => JSON.stringify(row)).join('\n') + '\n');

  // 3. 写入 research/mcc/mcc_trials_2026.sqlite
  const dbPath = join(OUT_DIR, 'mcc_trials_2026.sqlite');
  if (existsSync(dbPath)) rmSync(dbPath);
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE trials (
      record_id TEXT PRIMARY KEY,
      merged_sources TEXT NOT NULL,
      source_id TEXT NOT NULL,
      title TEXT,
      study_type TEXT,
      sponsors TEXT,
      registry_numbers TEXT,
      dates TEXT,
      source_url TEXT,
      retrieved_at TEXT,
      status_note TEXT NOT NULL DEFAULT '登记状态，未核实',
      snapshot_date TEXT NOT NULL
    );
    CREATE INDEX idx_trials_source ON trials(source_id);
    CREATE TABLE source_statuses (
      query TEXT NOT NULL,
      source_id TEXT,
      state TEXT,
      reason_code TEXT,
      coverage TEXT,
      completeness TEXT,
      total_records INTEGER
    );
  `);
  const insTrial = db.prepare(
    'INSERT INTO trials (record_id, merged_sources, source_id, title, study_type, sponsors, registry_numbers, dates, source_url, retrieved_at, status_note, snapshot_date) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
  );
  const insStatus = db.prepare(
    'INSERT INTO source_statuses (query, source_id, state, reason_code, coverage, completeness, total_records) VALUES (?,?,?,?,?,?,?)'
  );

  for (const r of jsonlRows) {
    insTrial.run(
      r.recordId,
      JSON.stringify(r.mergedSources),
      r.sourceId,
      r.title,
      r.studyType,
      r.sponsor ? JSON.stringify(r.sponsor) : null,
      r.registryNumbers ? JSON.stringify(r.registryNumbers) : null,
      r.dates ? JSON.stringify(r.dates) : null,
      r.sourceUrl,
      r.retrievedAt,
      r.statusNote,
      r.snapshotDate
    );
  }
  for (const qs of perQuery) {
    insStatus.run(
      qs.query,
      qs.sourceId,
      qs.state,
      qs.reasonCode,
      JSON.stringify({ pages: qs.pages, fetched: qs.fetchedRecords }),
      JSON.stringify({ complete: qs.fetchedRecords >= qs.totalRecords }),
      qs.totalRecords
    );
  }
  const dbCount = db.prepare('SELECT COUNT(*) AS n FROM trials').get().n;
  const statusCount = db.prepare('SELECT COUNT(*) AS n FROM source_statuses').get().n;
  db.close();

  // 4. 写入 research/mcc/manifest.json
  const manifest = {
    topic: 'merkel cell carcinoma',
    year: '2026',
    snapshotDate: SNAPSHOT_DATE,
    retrievedAt: RETRIEVED_AT,
    source: 'ClinicalTrials.gov API v2',
    tool: 'scripts/fetch-mcc-trials-2026.mjs',
    queries: QUERIES,
    recordCount: jsonlRows.length,
    dbCount,
    sourceStatusRows: statusCount,
    relevantCount: relevantRecords.length,
    interventionalCount,
    recruitingOrPlannedCount: recruitingCount,
    chinaSiteCount,
    honesty: snapshotPayload.honesty,
    files: {
      'trials-2026.jsonl': { sha256: sha256File(jsonlPath) },
      'mcc_trials_2026.sqlite': { sha256: sha256File(dbPath) },
    },
  };
  writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));

  // 5. 写入 research/mcc/README.md
  const readmeContent = `# 默克尔细胞癌（Merkel Cell Carcinoma）临床试验实采快照

- **病种**：默克尔细胞癌（Merkel Cell Carcinoma · 小默宝 MerkelPal · NCCN #44 / 罕见病 #19）
- **快照日期**：${SNAPSHOT_DATE}（UTC 采集时间：${RETRIEVED_AT}）
- **数据来源**：ClinicalTrials.gov API v2 (\`${API_BASE}\`)
- **去重总记录数**：${allRecords.length} 条
- **MCC 直接相关数**：${relevantRecords.length} 条
- **干预性研究**：${interventionalCount} 条｜**招募中/即将招募**：${recruitingCount} 条｜**含中国研究中心**：${chinaSiteCount} 条
- **检索式**：${QUERIES.map((q) => `${q.param}=${q.keyword}`).join('；')}

## 产出文件
1. \`../trials-snapshot.json\`：全量结构化试验快照（含入排标准、干预措施、分期/地区等字段，供前端/匹配引擎读取）
2. \`manifest.json\`：快照元数据与 SHA-256 校验清单
3. \`trials-2026.jsonl\`：符合 \`check-trial-snapshot.mjs\` 标准的 JSONL 文件（${jsonlRows.length} 行）
4. \`mcc_trials_2026.sqlite\`：SQLite 数据库（\`trials\` 表 ${dbCount} 行，\`source_statuses\` 表 ${statusCount} 行）

> 口径声明：登记 ≠ 有效 ≠ 安全 ≠ 可入组；所有试验仅作信息检索与就诊沟通准备参考，不替代临床团队核实。
`;
  writeFileSync(join(OUT_DIR, 'README.md'), readmeContent);

  console.log(`\n✓ 快照完成：共 ${allRecords.length} 条（直接相关 ${relevantRecords.length} 条，干预性 ${interventionalCount} 条，招募/待招募 ${recruitingCount} 条，含中国中心 ${chinaSiteCount} 条）`);
  console.log(`  - ${SNAPSHOT_JSON_PATH}`);
  console.log(`  - ${OUT_DIR}/manifest.json + trials-2026.jsonl + mcc_trials_2026.sqlite + README.md`);
}

main().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
