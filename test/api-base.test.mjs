import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeApiBase, validateApiBase, buildApiUrl, guardStartupApiBase, detectForm } from '../lib/api-base.js';

test('api-base: 独立启动空串与宿主挂载 /api/mcc 均合法', () => {
  assert.equal(validateApiBase('').ok, true);
  assert.equal(validateApiBase('/api/mcc').ok, true);
  assert.equal(buildApiUrl('', '/api/bootstrap'), '/api/bootstrap');
  assert.equal(buildApiUrl('/api/mcc', '/api/bootstrap'), '/api/mcc/api/bootstrap');
});

test('api-base: 拒绝以 /api 结尾（防交界处 /api/api 重复）', () => {
  assert.equal(validateApiBase('/api').ok, false);
  assert.equal(validateApiBase('/mcc/api').ok, false);
});

test('api-base: 拒绝完整 http(s) URL 与含空白前缀', () => {
  assert.equal(validateApiBase('https://example.com/api/mcc').ok, false);
  assert.equal(validateApiBase('/api/mcc test').ok, false);
});

test('api-base: guardStartupApiBase 失败不抛异常、返回错误横幅', () => {
  const bad = guardStartupApiBase('/api');
  assert.equal(bad.ok, false);
  assert.ok(bad.banner && bad.banner.title);
  const ok = guardStartupApiBase('/api/mcc/');
  assert.equal(ok.ok, true);
  assert.equal(ok.base, '/api/mcc');
});

test('api-base: detectForm 区分 standalone 与 hosted', () => {
  assert.equal(detectForm(''), 'standalone');
  assert.equal(detectForm('/'), 'standalone');
  assert.equal(detectForm('/api/mcc'), 'hosted');
  assert.equal(normalizeApiBase('api/mcc/'), '/api/mcc');
});
