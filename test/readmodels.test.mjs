import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, closeStore } from '../dsh/store.js';
import { seedDemoData } from '../dsh/demo.js';
import {
  readBootstrap, readDerivedStatus, bootstrapForExit,
  filterNonPrivate, buildDashboardSummary, buildExportBundle, buildAgentContext,
} from '../dsh/readmodels.js';

function seededDb() {
  const db = openStore(':memory:');
  seedDemoData(db);
  return db;
}

test('readmodels: 播种 2 套默克尔细胞癌演示档案（赵建国 / 钱明远）与 8 项核心指标', () => {
  const db = seededDb();
  try {
    const boot = readBootstrap(db);
    assert.equal(boot.TODAY, '2026-11-23');
    assert.equal(boot.metricDefs.length, 8);
    assert.equal(boot.profiles.length, 2);
    assert.equal(boot.profiles[0].id, 'demo_a_zhao');
    assert.equal(boot.profiles[0].name, '赵建国');
    assert.equal(boot.profiles[1].id, 'demo_b_qian');
    assert.equal(boot.profiles[1].name, '钱明远');
  } finally {
    closeStore(db);
  }
});

test('readmodels: 档案 A 含单点化验及 1 条私密感受', () => {
  const db = seededDb();
  try {
    const a = readBootstrap(db).profiles[0];
    assert.equal(a.labs.filter((l) => l.metricKey === 'NSE').length, 1);
    assert.equal(a.labs.filter((l) => l.metricKey === 'MCPYV_TITER').length, 1);
    assert.equal(a.feelings.filter((f) => f.is_private === 1).length, 1);
    assert.equal(a.radiationCourses[0].doneFractions, 15);
  } finally {
    closeStore(db);
  }
});

test('readmodels: 档案 B 含 8 点 NSE/LDH/ALT/TSH/ANC 及 20 周期免疫治疗', () => {
  const db = seededDb();
  try {
    const b = readBootstrap(db).profiles[1];
    const nse = b.labs.filter((l) => l.metricKey === 'NSE');
    const ldh = b.labs.filter((l) => l.metricKey === 'LDH');
    const alt = b.labs.filter((l) => l.metricKey === 'ALT');
    const tsh = b.labs.filter((l) => l.metricKey === 'TSH');
    const anc = b.labs.filter((l) => l.metricKey === 'ANC');
    const mcpyv = b.labs.filter((l) => l.metricKey === 'MCPYV_TITER');

    assert.equal(nse.length, 8);
    assert.equal(ldh.length, 8);
    assert.equal(alt.length, 8);
    assert.equal(tsh.length, 8);
    assert.equal(anc.length, 8);
    assert.equal(mcpyv.length, 5);
    assert.equal(b.immunotherapyCycles.length, 20);
    assert.equal(b.immunotherapyCycles[2].held, true);
  } finally {
    closeStore(db);
  }
});

test('readmodels: 出口 1（看板摘要）严格隔离私密感受与私密光防护日记', () => {
  const db = seededDb();
  try {
    const a = readBootstrap(db).profiles[0];
    const dashA = buildDashboardSummary(a);
    assert.equal(dashA.isolatedPrivateCount, 1);
    assert.ok(!JSON.stringify(dashA).includes('不想让女儿知道'));

    const b = readBootstrap(db).profiles[1];
    const dashB = buildDashboardSummary(b);
    assert.equal(dashB.isolatedPrivateCount, 3);
    assert.ok(!JSON.stringify(dashB).includes('戴帽子被邻居议论'));
  } finally {
    closeStore(db);
  }
});

test('readmodels: 出口 2（复诊导出）严格剥离全部 is_private=1 记录', () => {
  const db = seededDb();
  try {
    const exp = bootstrapForExit(db, 'export');
    const txt = JSON.stringify(exp);
    assert.ok(!txt.includes('不想让女儿知道'));
    assert.ok(!txt.includes('戴帽子被邻居议论'));
    assert.equal(exp.profiles[0].feelings.length, 1);
    assert.equal(exp.profiles[1].feelings.length, 1);
  } finally {
    closeStore(db);
  }
});

test('readmodels: 出口 3（AI 上下文）强制过滤私密记录', () => {
  const db = seededDb();
  try {
    const ai = bootstrapForExit(db, 'ai');
    const txt = JSON.stringify(ai);
    assert.ok(!txt.includes('不想让女儿知道'));
    assert.ok(!txt.includes('戴帽子被邻居议论'));
    assert.ok(ai.profiles[0].boundary.includes('已隔离全部私密记录'));
  } finally {
    closeStore(db);
  }
});

test('readmodels: filterNonPrivate 正确拦截 is_private=1 / private=true', () => {
  const rows = [
    { id: 1, is_private: 0 },
    { id: 2, is_private: 1 },
    { id: 3, private: true },
    { id: 4, isPrivate: true },
    { id: 5, private: false },
  ];
  const out = filterNonPrivate(rows);
  assert.deepEqual(out.map((x) => x.id), [1, 5]);
});

test('readmodels: readDerivedStatus 准确计算最新指标与比值', () => {
  const db = seededDb();
  try {
    const stA = readDerivedStatus(db, 'demo_a_zhao');
    assert.equal(stA.latestNse.value, 12.4);
    assert.equal(stA.latestMcpyv.value, 1280);
    assert.equal(stA.latestLdh.ulnRatio, 0.74);
    assert.equal(stA.latestAlt.ulnRatio, 0.48);

    const stB = readDerivedStatus(db, 'demo_b_qian');
    assert.equal(stB.latestNse.value, 16.8);
    assert.equal(stB.latestLdh.ulnRatio, 0.92);
    assert.equal(stB.latestAlt.ulnRatio, 0.72);
  } finally {
    closeStore(db);
  }
});
