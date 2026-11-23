import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase } from '../lib/db.mjs';

test('lib/db.mjs: createDatabase 内存建库、播种与业务表完整性', () => {
  const handle = createDatabase({ file: ':memory:', seedDemo: true });
  try {
    assert.equal(handle.tables().length, 25);
    assert.equal(handle.listSubjects().length, 2);
    const subA = handle.getSubject('demo_a_zhao');
    assert.equal(subA.name, '赵建国');
    assert.equal(handle.derivedStatus('demo_a_zhao').latestNse.value, 12.4);
  } finally {
    handle.close();
  }
});

test('lib/db.mjs: 真实 SQLite 文件持久化跨重开不丢数据', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcc-db-persist-'));
  const file = join(dir, 'test.sqlite');
  try {
    const h1 = createDatabase({ file, seedDemo: true });
    const key = h1.createSubject({ name: '持久化测试患者', age: 68, meta: 'AJCC IIA期' });
    h1.close();

    const h2 = createDatabase({ file, seedDemo: true });
    const found = h2.getSubject(key);
    assert.ok(found);
    assert.equal(found.name, '持久化测试患者');
    assert.equal(found.isDemo, false);
    h2.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('lib/db.mjs: bootstrap 导出与 AI 出口均剥离私密记录', () => {
  const handle = createDatabase({ file: ':memory:', seedDemo: true });
  try {
    const exp = handle.bootstrap('export');
    const ai = handle.bootstrap('ai');
    assert.ok(!JSON.stringify(exp).includes('不想让女儿知道'));
    assert.ok(!JSON.stringify(ai).includes('不想让女儿知道'));
  } finally {
    handle.close();
  }
});

test('lib/db.mjs: 空档案名抛出校验异常', () => {
  const handle = createDatabase({ file: ':memory:', seedDemo: false });
  try {
    assert.throws(() => handle.createSubject({ name: '   ' }), /档案名称不能为空/);
  } finally {
    handle.close();
  }
});
