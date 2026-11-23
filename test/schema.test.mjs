import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore, closeStore, migrate, tableNames, sha256 } from '../dsh/store.js';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

test('schema: 建库生成全部 24 张默克尔细胞癌业务表', () => {
  const db = openStore(':memory:');
  try {
    const names = tableNames(db);
    assert.equal(names.length, 25);
    for (const must of [
      'subjects', 'metric_defs', 'lab_results', 'mcc_pathology',
      'lesion_sites', 'excision_records', 'slnb_surgery_records',
      'radiation_courses', 'immunotherapy_cycles', 'irae_events',
      'sun_protection_logs', 'immune_status_history', 'feelings_logs',
      'trials_matches', 'visit_prep_items', 'reports', 'app_setting'
    ]) {
      assert.ok(names.includes(must), `缺少表 ${must}`);
    }
  } finally {
    closeStore(db);
  }
});

test('schema: 重复 migrate 幂等且记录 sha256 ledger', () => {
  const db = openStore(':memory:');
  try {
    const second = migrate(db);
    assert.equal(second.ran, 0);
    assert.ok(second.total >= 1);
    const ledger = db.prepare('SELECT migration, sha256 FROM schema_migrations ORDER BY rowid').all();
    assert.equal(ledger.length, 2);
    assert.equal(ledger[0].migration, '0001_initial.sql');
    assert.equal(ledger[1].migration, '0002_app_setting.sql');
  } finally {
    closeStore(db);
  }
});

test('schema: freeze-contract.md 包含 0001_initial.sql 真实哈希', () => {
  const sql0 = readFileSync(join(ROOT, 'schema/0001_initial.sql'), 'utf8');
  const contract = readFileSync(join(ROOT, 'schema/freeze-contract.md'), 'utf8');
  assert.ok(contract.includes(sha256(sql0)), 'freeze-contract.md 必须包含 0001_initial.sql 真实 sha256');
});

test('schema: 零判读列约束（无 diagnosis / stage / grade / risk_level / prognosis 列）', () => {
  const db = openStore(':memory:');
  try {
    const banned = /^(diagnosis|stage|grade|risk_level|severity|prognosis|efficacy|conclusion|verdict)$/i;
    for (const t of tableNames(db)) {
      const cols = db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
      for (const col of cols) {
        assert.ok(!banned.test(col), `表 ${t} 发现禁止判读列 ${col}`);
      }
    }
  } finally {
    closeStore(db);
  }
});

test('schema: feelings_logs 的 is_private 缺省值为 1', () => {
  const db = openStore(':memory:');
  try {
    const cols = db.prepare('PRAGMA table_info(feelings_logs)').all();
    const priv = cols.find((c) => c.name === 'is_private');
    assert.ok(priv, 'feelings_logs 缺少 is_private 列');
    assert.equal(String(priv.dflt_value), '1', 'feelings_logs.is_private 默认值必须为 1');
  } finally {
    closeStore(db);
  }
});

test('schema: 外键约束 PRAGMA foreign_keys 已启用', () => {
  const db = openStore(':memory:');
  try {
    const row = db.prepare('PRAGMA foreign_keys').get();
    assert.equal(row.foreign_keys, 1);
  } finally {
    closeStore(db);
  }
});
