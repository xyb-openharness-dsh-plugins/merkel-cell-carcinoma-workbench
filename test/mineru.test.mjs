import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  resolveMineruToken, saveMineruToken, importFiles,
  parseLocalText, toCandidates,
} from '../dsh/mineru.js';
import { extractObservationCandidates } from '../dsh/extract.js';
import { Workbench } from '../dsh/workbench.js';

test('mineru: resolveMineruToken 文件优先于环境变量', () => {
  const res = resolveMineruToken({
    readFileFn: () => 'file-token-1234',
    env: { MINERU_TOKEN: 'env-token-9999' },
    tokenFile: '/fake/path',
  });
  assert.equal(res.source, 'file');
  assert.equal(res.token, 'file-token-1234');
});

test('mineru: saveMineruToken 落盘 0600 密钥文件并拒绝空串', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcc-token-'));
  const file = join(dir, 'mineru-token');
  try {
    assert.equal(saveMineruToken('', { tokenFile: file }).saved, false);
    const saved = saveMineruToken('demo-mineru-key-8888', { tokenFile: file });
    assert.equal(saved.saved, true);
    assert.equal(statSync(file).mode & 0o777, 0o600);
    const resolved = resolveMineruToken({ tokenFile: file, env: {} });
    assert.equal(resolved.token, 'demo-mineru-key-8888');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('mineru: 导入格式过滤与大小限制', () => {
  const batch = importFiles([
    { name: 'report.txt', size: 100 },
    { name: 'scan.pdf', size: 2048 },
    { name: 'bad.exe', size: 10 },
  ]);
  assert.equal(batch.accepted.length, 2);
  assert.equal(batch.rejected.length, 1);
});

test('mineru: extractObservationCandidates 精准抽取 MCC 指标并排除无关项', () => {
  const md = [
    '报告日期：2026-09-15',
    '| 项目 | 结果 | 单位 |',
    '| --- | --- | --- |',
    '| 神经元特异性烯醇化酶 (NSE) | 12.4 | ng/mL |',
    '| 乳酸脱氢酶 (LDH) | 186 | U/L |',
    '| 糖化血红蛋白 (HbA1c) | 6.2 | % |',
    '| 促甲状腺激素 (TSH) | 2.40 | mIU/L |',
    '| 中性粒细胞绝对值 (ANC) | 3.6 | 10^9/L |',
    '| 谷丙转氨酶 (ALT) | 24 | U/L |',
  ].join('\n');
  const cands = extractObservationCandidates(md, '2026-09-15');
  const codes = cands.map((c) => c.payload.metricCode);
  assert.deepEqual(codes, ['NSE', 'LDH', 'TSH', 'ANC', 'ALT']);
});

test('mineru: Workbench 端到端导入与候选存储', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcc-mineru-wb-'));
  const wb = new Workbench({ root: dir });
  try {
    wb.open();
    const imp = wb.mineruImport({ profileKey: 'demo_a_zhao', files: [{ name: 'lab.txt', size: 120 }] });
    assert.equal(imp.ok, true);
    const ext = wb.mineruExtractLocal({
      batchRowId: imp.batchRowId,
      name: 'lab.txt',
      text: '报告日期：2026-09-15\nNSE: 12.4 ng/mL\nLDH: 186 U/L',
      dateHint: '2026-09-15',
    });
    assert.equal(ext.candidatesCount, 2);
    const ver = wb.mineruVerify({ candidateId: ext.candidates[0].candidateId, inUse: true });
    assert.equal(ver.inUse, true);
  } finally {
    wb.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
