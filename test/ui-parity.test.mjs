import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILES, expected, OUT } from '../scripts/migrate-public.mjs';
import { version, displayVersion } from '../lib/version.js';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

test('ui-parity: public/ 全部 10 文件与 prototypes/v0.2 定点移植严格同源', () => {
  for (const f of FILES) {
    const pub = readFileSync(join(OUT, f), 'utf8');
    assert.equal(pub, expected(f), `public/${f} 与定点移植产物不一致`);
  }
});

test('ui-parity: public/app.js 已关闭风格选择器且不含未闭合模板', () => {
  const app = readFileSync(join(OUT, 'app.js'), 'utf8');
  assert.ok(app.includes('var SHOW_STYLE_PICKER = false;'));
  assert.ok(!app.includes('var SHOW_STYLE_PICKER = true;'));
  assert.ok(app.includes('__API_BASE__'));
});

test('ui-parity: public/index.html 仅使用版本占位符且无硬编码版本或日期', () => {
  const html = readFileSync(join(OUT, 'index.html'), 'utf8');
  assert.ok(html.includes('__VERSION_DISPLAY__'));
  assert.ok(html.includes('__BUILD_DATE__'));
  assert.ok(!/v\d+\.\d+\.\d+/.test(html));
  assert.ok(!/\b20\d\d-\d\d-\d\d\b/.test(html));
});

test('version-inject: VERSION / package.json / lib/version.js 四处版本同源为 0.1.0', () => {
  const vFile = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim();
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(vFile, '0.1.0');
  assert.equal(pkg.version, vFile);
  assert.equal(version, vFile);
  assert.equal(displayVersion, 'v' + vFile);
});
