#!/usr/bin/env node
/**
 * public/ 定点移植（小默宝 MerkelPal · 默克尔细胞癌工作台）：复制原型 → 定点替换，绝不手抄。
 *
 * 内置 L162 三道闸：
 *   ① sub() 函数 replacement + 替换未命中直接抛；
 *   ② assertHtmlIntegrity()（属性缺闭引号 / 标签内嵌 < / script·style 开闭不平衡）；
 *   ③ assertCodeIntegrity()（源里 $$( 在产物里一个不少）+ SHOW_STYLE_PICKER 置 false。
 *
 * 用法：node scripts/migrate-public.mjs [--check] [--self-test]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, 'prototypes/v0.2');
const OUT = join(ROOT, 'public');
const CHECK = process.argv.includes('--check');
const FILES = [
  'index.html',
  'app.js',
  'style.css',
  'demo-data.js',
  'primer-data.js',
  'primer.js',
  'primer.css',
  'page-view.js',
  'page-view.css',
  'trial-match.js',
];

const TITLE_OLD = '<title>小默宝 MerkelPal · 默克尔细胞癌工作台（交互原型 v0.1）</title>';
const TITLE_NEW = '<title>小默宝 MerkelPal · 默克尔细胞癌工作台</title>\n  <meta name="robots" content="noindex,nofollow">';
const BAR_OLD = '    <span>交互原型 v0.1 · 全部为模拟资料 · 0 患者访谈 · 合成示例</span>\n    <span>仅本页演示 · 未接入 DSH/AI</span>';
const BAR_NEW = '    <span>本机工作台 · 数据留在本地 · AI 面板由宿主提供 · 0 患者访谈首发版</span>\n    <span>版本 <b>__VERSION_DISPLAY__</b></span>';
const CHIP_OLD = '<span class="ver-chip" id="ver-chip">v0.1.0</span>';
const CHIP_NEW = '<span class="ver-chip" id="ver-chip">__VERSION_DISPLAY__</span>';
const FOOT_OLD = '<b id="app-version">v0.1.0</b><em id="app-build">2026-11-23</em>';
const FOOT_NEW = '<b id="app-version">__VERSION_DISPLAY__</b><em id="app-build">__BUILD_DATE__</em>';
const APPINFO_OLD = "var APP_INFO = { version: 'v0.1.0', build: '2026-11-23' };";
const APPINFO_NEW = "var APP_INFO = { version: '__VERSION_DISPLAY__', build: '__BUILD_DATE__' };";
const PICKER_ON = 'var SHOW_STYLE_PICKER = true;';
const PICKER_OFF = 'var SHOW_STYLE_PICKER = false;';

const BOOT_BLOCK = `

/* ── 开发/装机态混合数据源（scripts/migrate-public.mjs 注入；原型无此块）── */
;(function () {
  var apiBase = "__API_BASE__";
  if (location.protocol === 'file:') return;
  if (window.parent !== window) {
    for (var dieId of ['agent-pane', 'agent-splitter', 'agent-toggle']) {
      var dead = document.getElementById(dieId);
      if (dead && dead.parentNode) dead.parentNode.removeChild(dead);
    }
  }
  fetch(apiBase + '/api/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function (b) {
    if (!b || !Array.isArray(b.profiles) || !b.profiles.length || b.TODAY == null) throw new Error('bootstrap 形状不符');
    window.DEMO_DATA.TODAY = b.TODAY;
    if (Array.isArray(b.metricDefs) && b.metricDefs.length) window.DEMO_DATA.metricDefs = b.metricDefs;
    window.DEMO_DATA.profiles = b.profiles;
    window.MCC_API_BASE = apiBase;
    var app = window.MCC_APP;
    if (app && app.render) {
      app.state.profileId = b.profiles[0].id;
      app.state.route = 'dash';
      app.render();
    }
    fetch(apiBase + '/api/root').then(function (r) { return r.ok ? r.json() : null; }).then(function (info) {
      if (info && info.dir && app) {
        app.state.dataRoot = info.dir;
        var el = document.querySelector('#ready-store b');
        if (el) el.textContent = '已配置';
      }
    }).catch(function () {});
  }).catch(function (e) {
    console.warn('[mcc-workbench] bootstrap 不可用，继续使用演示数据：', String(e && e.message || e));
  });
})();`;

function sub(text, pattern, replacement, label) {
  const before = text;
  const out = text.replace(pattern, () => replacement);
  if (out === before) {
    throw new Error(`migrate-public: 替换点未命中（${label}）——请先对齐原型与替换常量，禁止静默 no-op`);
  }
  return out;
}

export function assertHtmlIntegrity(text, label = 'index.html') {
  const problems = [];
  if (/(?:href|src)\s*=\s*"[^"]*>/.test(text)) problems.push('属性缺闭引号');
  if (/<[a-z][^>]*<[a-z]/i.test(text)) problems.push('标签内出现未闭合的 <');
  const pairs = [['script', /<script\b/gi, /<\/script>/gi], ['style', /<style\b/gi, /<\/style>/gi]];
  for (const [name, openRe, closeRe] of pairs) {
    const open = (text.match(openRe) || []).length;
    const close = (text.match(closeRe) || []).length;
    if (open !== close) problems.push(`<${name}> 开闭不平衡（${open}/${close}）`);
  }
  if (problems.length) throw new Error(`migrate-public: ${label} HTML 完整性失败——${problems.join('；')}`);
  return text;
}

export function assertCodeIntegrity(produced, sources, label = 'app.js') {
  const count = (t, needle) => t.split(needle).length - 1;
  const want = sources.reduce((n, s) => n + count(s, '$$('), 0);
  const got = count(produced, '$$(');
  if (want !== got) {
    throw new Error(`migrate-public: ${label} 里 $$( 数量不符（产物 ${got} / 源 ${want}）`);
  }
  return produced;
}

function migrateIndex(s) {
  const out = sub(sub(sub(sub(s,
    TITLE_OLD, TITLE_NEW, 'TITLE'),
    BAR_OLD, BAR_NEW, 'BAR'),
    CHIP_OLD, CHIP_NEW, 'CHIP'),
    FOOT_OLD, FOOT_NEW, 'FOOT');
  return assertHtmlIntegrity(out, 'index.html');
}

function migrateApp(s) {
  const withPickerOff = sub(s, PICKER_ON, PICKER_OFF, 'SHOW_STYLE_PICKER');
  const out = sub(withPickerOff, APPINFO_OLD, APPINFO_NEW, 'APP_INFO') + BOOT_BLOCK;
  if (/var SHOW_STYLE_PICKER = true/.test(out)) throw new Error('开发版仍开启风格选择器');
  if (!out.includes(PICKER_OFF)) throw new Error('开发版缺少 SHOW_STYLE_PICKER = false');
  return assertCodeIntegrity(out, [s, BOOT_BLOCK], 'app.js');
}

function expected(name) {
  const src = readFileSync(join(SRC, name), 'utf8');
  if (name === 'index.html') return migrateIndex(src);
  if (name === 'app.js') return migrateApp(src);
  return src;
}

export function hasPrototype() {
  return existsSync(SRC) && FILES.every((f) => existsSync(join(SRC, f)));
}

export { FILES, migrateIndex, migrateApp, expected, SRC, OUT };

function check() {
  const problems = [];
  for (const f of FILES) {
    let current = '';
    try { current = readFileSync(join(OUT, f), 'utf8'); } catch { problems.push(`public/${f} 缺失`); continue; }
    if (current !== expected(f)) problems.push(`public/${f} 与原型定点移植产物不一致`);
  }
  if (problems.length) { console.error('✗ public/ 与 prototypes/v0.2 定点移植不一致：\n  ' + problems.join('\n  ')); process.exit(1); }
  console.log(`✓ public/ ${FILES.length} 件与 prototypes/v0.2 定点移植一致`);
}

function build() {
  mkdirSync(OUT, { recursive: true });
  for (const f of FILES) writeFileSync(join(OUT, f), expected(f));
  console.log(`✓ public/ 已从 prototypes/v0.2 定点移植（${FILES.length} 件）`);
}

function selfTest() {
  const results = [];
  const expectThrow = (name, fn) => {
    try { fn(); results.push([name, false, '未报错']); } catch (e) { results.push([name, true, String(e.message).slice(0, 90)]); }
  };
  const expectPass = (name, fn) => {
    try { fn(); results.push([name, true, '通过']); } catch (e) { results.push([name, false, String(e.message).slice(0, 90)]); }
  };
  expectThrow('HTML 属性缺闭引号必须红', () => assertHtmlIntegrity('<link rel="stylesheet" href="style.css?v=1>\n<div>', 'fixture'));
  expectThrow('标签内嵌未闭合 < 必须红', () => assertHtmlIntegrity('<div <span> x</span></div>', 'fixture'));
  expectThrow('script 开闭不平衡必须红', () => assertHtmlIntegrity('<script>var a=1;', 'fixture'));
  expectThrow('替换未命中必须红', () => sub('<p>别的文案</p>', '<title>旧</title>', '<title>新</title>', 'fixture'));
  expectThrow('$$( 被吃掉必须红', () => assertCodeIntegrity('function $(s){return document.querySelectorAll(s)}', ['function $$(s){return document.querySelectorAll(s)}'], 'fixture'));
  expectPass('正常 HTML 必须绿', () => assertHtmlIntegrity('<!doctype html><link rel="stylesheet" href="style.css"><script>var a=1;</script>', 'fixture'));
  expectPass('$$ 完整必须绿', () => assertCodeIntegrity('function $$(s){return a}', ['function $$(s){return a}'], 'fixture'));
  expectPass('替换命中必须绿', () => sub('<title>旧</title>', '<title>旧</title>', '<title>新</title>', 'fixture'));
  const bad = results.filter(([, ok]) => !ok);
  for (const [name, ok, note] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  — ${note}`);
  console.log(`\n${bad.length ? 'FAIL' : 'PASS'}  self-test ${results.length - bad.length}/${results.length}`);
  process.exit(bad.length ? 1 : 0);
}

const _invoked = (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) ||
  (process.argv[1] && process.argv[1].endsWith('migrate-public.mjs'));
if (_invoked) {
  if (process.argv.includes('--self-test')) selfTest();
  else if (CHECK) check();
  else build();
}
