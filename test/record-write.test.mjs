import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Workbench } from '../dsh/workbench.js';

function makeWb() {
  const dir = mkdtempSync(join(tmpdir(), 'mcc-wb-test-'));
  const wb = new Workbench({ root: dir });
  wb.open();
  return { wb, dir, cleanup: () => { wb.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('record-write: createSubject 写入真实患者档案 is_demo=0 且与演示档案并存', () => {
  const { wb, cleanup } = makeWb();
  try {
    const created = wb.createSubject({ name: '李阿姨', age: 71, meta: 'AJCC IIA期' });
    assert.ok(created.profileKey.startsWith('local-'));
    assert.equal(created.isDemo, false);
    const all = wb.listSubjects();
    assert.equal(all.length, 3);
    assert.equal(all.filter((s) => !s.isDemo).length, 1);
  } finally {
    cleanup();
  }
});

test('record-write: deleteSubject 保护演示档案不可删除、允许删除真实档案', () => {
  const { wb, cleanup } = makeWb();
  try {
    const deny = wb.deleteSubject('demo_a_zhao');
    assert.equal(deny.deleted, null);
    const created = wb.createSubject({ name: '临时档案' });
    const ok = wb.deleteSubject(created.profileKey);
    assert.equal(ok.deleted, created.profileKey);
    assert.equal(wb.listSubjects().length, 2);
  } finally {
    cleanup();
  }
});

test('record-write: addRecord 写入 lab 与 sun（自评记录可指定 is_private）', () => {
  const { wb, cleanup } = makeWb();
  try {
    const rLab = wb.addRecord({
      kind: 'lab', profileKey: 'demo_a_zhao',
      payload: { metricKey: 'NSE', date: '2026-11-23', value: 13.1, refHigh: 16.3 },
    });
    assert.equal(rLab.ok, true);
    const rSun = wb.addRecord({
      kind: 'sun', profileKey: 'demo_a_zhao',
      payload: { logDate: '2026-11-23', selfScore: 8, skinCheckDone: 1, note: '戴宽檐帽出门' },
    });
    assert.equal(rSun.ok, true);
    const boot = wb.bootstrap();
    const a = boot.profiles.find((p) => p.id === 'demo_a_zhao');
    assert.ok(a.labs.some((l) => l.date === '2026-11-23' && l.value === 13.1));
    const latestSun = a.sunProtectionLogs[0];
    assert.equal(latestSun.selfScore, 8);
  } finally {
    cleanup();
  }
});

test('record-write: addRecord 支持 pathology / lesion / excision / slnb / radiation / immunotherapy', () => {
  const { wb, cleanup } = makeWb();
  try {
    const { profileKey } = wb.createSubject({ name: '新患者B' });
    assert.equal(wb.addRecord({ kind: 'pathology', profileKey, payload: { histologyText: 'Merkel细胞癌', ajccRecordText: 'AJCC IIIA期' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'lesion', profileKey, payload: { bodySite: '左前臂', siteKind: 'primary' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'excision', profileKey, payload: { procedureText: '广泛切除', marginCmText: '2.0 cm' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'slnb', profileKey, payload: { basinText: '左腋窝', nodesRemoved: 2, nodesPositive: 0 } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'radiation', profileKey, payload: { targetKind: 'primary_bed', totalDoseGy: 50, fractions: 25 } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'immunotherapy', profileKey, payload: { drugText: '阿维鲁单抗', cycleNo: 1 } }).ok, true);

    const sub = wb.bootstrap().profiles.find((p) => p.id === profileKey);
    assert.equal(sub.pathology.length, 1);
    assert.equal(sub.lesionSites.length, 1);
    assert.equal(sub.excisionRecords.length, 1);
    assert.equal(sub.slnbSurgeryRecords.length, 1);
    assert.equal(sub.radiationCourses.length, 1);
    assert.equal(sub.immunotherapyCycles.length, 1);
  } finally {
    cleanup();
  }
});

test('record-write: addRecord 支持 irae / q / report / feel / meds / trial_save', () => {
  const { wb, cleanup } = makeWb();
  try {
    assert.equal(wb.addRecord({ kind: 'irae', profileKey: 'demo_a_zhao', payload: { organKind: 'skin', eventDate: '2026-11-23', ctcaeRecordedLevel: 1, descriptionText: '轻微瘙痒' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'q', profileKey: 'demo_a_zhao', payload: { title: '复查频率？' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'report', profileKey: 'demo_a_zhao', payload: { title: '病理报告单' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'feel', profileKey: 'demo_a_zhao', payload: { body: '私密随访测试记录' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'meds', profileKey: 'demo_a_zhao', payload: { name: '防晒乳' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'trial_save', profileKey: 'demo_a_zhao', payload: { recordId: 'ctgov:NCT03798639', nctId: 'NCT03798639', title: 'Retifanlimab Study' } }).ok, true);
  } finally {
    cleanup();
  }
});

test('record-write: 非法参数与不存在的档案必须抛错拒绝', () => {
  const { wb, cleanup } = makeWb();
  try {
    assert.throws(() => wb.createSubject({ name: '' }), /请填写档案名/);
    assert.throws(() => wb.addRecord({ kind: 'lab', profileKey: 'ghost', payload: { date: '2026-11-23', value: 1 } }), /档案不存在/);
    assert.throws(() => wb.addRecord({ kind: 'unknown_kind', profileKey: 'demo_a_zhao', payload: {} }), /不支持的记录类型/);
  } finally {
    cleanup();
  }
});
