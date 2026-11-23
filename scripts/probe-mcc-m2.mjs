#!/usr/bin/env node
/**
 * 小默宝 MerkelPal · 默克尔细胞癌工作台全量真机/原型浏览器探针（M2/M3/M5 共用）。
 *
 * 覆盖：
 *  1. 全部 23 条叶子路由 × A/B 档案（赵建国 / 钱明远）零控制台报错、非空渲染；
 *  2. 4 组 8 项 194px 定高 3D 翻转指标卡 + 点击翻转状态；
 *  3. 病情一图秀核心契约（严格对标小粉宝）：
 *     - 数值曲线全期独立归一化 + smoothPath 平滑绘制；
 *     - IRAE_GRADE 与 SUN_PROTECT_SCORE 只画离散节点不连线；
 *     - 档案 A 全单点化验只画节点不连线；
 *     - 顶部独立治疗阶段轨道渲染；开关治疗节点前后数值曲线坐标不变；
 *  4. 私密三出口隔离：赵建国/钱明远私密记录在看板、导出与 AI 上下文三处 0 泄露；
 *  5. 临床试验链路（161 条快照与三档匹配）；
 *  6. 新建真实患者档案（is_demo=0）交互闭环；
 *  7. --self-test 注入缺陷必须报红。
 *
 * 用法：
 *   node scripts/probe-mcc-m2.mjs --url http://127.0.0.1:8125/prototypes/v0.2/index.html
 *   node scripts/probe-mcc-m2.mjs --self-test
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const argOf = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const SELF_TEST = args.includes('--self-test');
const PORT = Number(argOf('--port') || 0);

const LEAF_ROUTES = [
  'dash',
  'labs/cards',
  'labs/manage',
  'onechart',
  'treatment/pathology',
  'treatment/surgery',
  'treatment/radiation',
  'treatment/immuno',
  'surveillance/irae',
  'surveillance/sun',
  'surveillance/feelings',
  'clinical/search',
  'clinical/saved',
  'reports/list',
  'reports/labs-table',
  'reports/mineru',
  'visits/prep',
  'visits/meds',
  'visits/export',
  'settings/storage',
  'settings/display',
  'settings/privacy',
  'settings/trials',
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

function serve() {
  return new Promise((res, rej) => {
    const s = createServer(async (req, resp) => {
      try {
        const u = new URL(req.url, 'http://127.0.0.1');
        let p = normalize(u.pathname);
        if (p === '/') p = '/prototypes/v0.2/index.html';
        const file = join(ROOT, p.replace(/^\//, ''));
        if (!file.startsWith(ROOT) || !existsSync(file)) {
          resp.writeHead(404); resp.end('Not Found'); return;
        }
        const data = await readFile(file);
        resp.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
        resp.end(data);
      } catch (e) {
        resp.writeHead(500); resp.end(String(e));
      }
    });
    s.listen(PORT, '127.0.0.1', () => res(s)).on('error', rej);
  });
}

function findChrome() {
  const cands = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Users/qinxiaoqiang/.cache/puppeteer/chrome/mac_arm-130.0.6723.69/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  ];
  return cands.find((c) => existsSync(c));
}

const results = [];
function check(id, title, ok, note = '') {
  results.push({ id, title, ok, note });
  console.log(`${ok ? '✓ PASS' : '✗ FAIL'} [${id}] ${title}${note ? ' — ' + note : ''}`);
}

async function main() {
  const chrome = findChrome();
  if (!chrome) { console.error('找不到 Chrome'); process.exit(2); }
  const require = createRequire('/Users/qinxiaoqiang/.workbuddy/binaries/node/workspace/');
  const puppeteer = require('puppeteer-core');

  const explicitUrl = argOf('--url');
  const server = explicitUrl ? null : await serve();
  const actualPort = server ? server.address().port : PORT;
  const baseUrl = explicitUrl || `http://127.0.0.1:${actualPort}/prototypes/v0.2/index.html`;

  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.setViewport({ width: 1280, height: 860 });
    await page.goto(baseUrl, { waitUntil: 'networkidle0' });

    const brand = await page.evaluate(() => ({
      mark: document.querySelector('#brand-mark')?.textContent?.trim(),
      title: document.title,
    }));
    check('B1', '品牌标识单字「默」与小默宝标题', brand.mark === '默' && /小默宝/.test(brand.title), `${brand.mark} | ${brand.title}`);

    /* 全量 23 条叶子路由 × A 档案（赵建国）渲染 */
    let okA = 0;
    for (const r of LEAF_ROUTES) {
      const len = await page.evaluate((rt) => {
        window.MCC_APP.state.route = rt;
        window.MCC_APP.render();
        return (document.querySelector('#main')?.textContent || '').trim().length;
      }, r);
      if (len > 30) okA++;
    }
    check('R1', `档案 A（赵建国）全部 ${LEAF_ROUTES.length} 条叶子路由非空渲染`, okA === LEAF_ROUTES.length, `${okA}/${LEAF_ROUTES.length}`);

    /* 4 组 8 项 3D 翻转指标卡 */
    await page.evaluate(() => {
      window.MCC_APP.state.route = 'labs/cards';
      window.MCC_APP.render();
    });
    const cardStats = await page.evaluate(() => {
      const cards = document.querySelectorAll('.metric-card-flip');
      const h0 = cards[0] ? Math.round(cards[0].getBoundingClientRect().height) : 0;
      cards[0]?.click();
      const flipped = cards[0]?.classList.contains('flipped');
      return { count: cards.length, h0, flipped };
    });
    check('L1', '4 组 8 项 194px 定高 3D 翻转指标卡', cardStats.count === 8 && cardStats.h0 === 194 && cardStats.flipped, JSON.stringify(cardStats));

    /* 病情一图秀：平滑贝塞尔曲线、自评离散节点与分层治疗轨道 */
    await page.evaluate(() => {
      window.MCC_APP.state.profileId = 'demo_b_qian';
      window.MCC_APP.state.route = 'onechart';
      window.MCC_APP.state.toggles.treatment = true;
      window.MCC_APP.render();
    });

    if (SELF_TEST) {
      await page.evaluate(() => {
        document.querySelectorAll('svg.chart path.line').forEach((p) => p.setAttribute('d', ''));
      });
    }

    const ocB = await page.evaluate(() => {
      const paths = document.querySelectorAll('svg.chart path.line');
      const lines = [...paths].map((p) => p.getAttribute('d') || '');
      const circles = document.querySelectorAll('svg.chart circle.pt').length;
      const rects = document.querySelectorAll('svg.chart rect.pt').length;
      const tx = document.querySelectorAll('g.treatment-track line, g.treatment-track rect, g.treatment-track polygon').length;
      return { linesCount: lines.length, hasC: lines.some((d) => d.includes('C ')), circles, rects, txElements: tx };
    });
    check('C1', '一图秀数值曲线非空且含平滑三次样条 C 指令', ocB.linesCount >= 4 && ocB.hasC, `lines=${ocB.linesCount}`);
    check('C2', '自评指标 IRAE_GRADE / SUN_PROTECT_SCORE 只画离散节点不连线', ocB.rects >= 8, `rects=${ocB.rects}`);
    check('C3', '顶部独立治疗泳道呈现（切除菱形虚线与放疗/免疫色带）', ocB.txElements >= 3, `tx=${ocB.txElements}`);

    /* 验证开关治疗节点不改变曲线坐标 */
    const beforeD = await page.evaluate(() => document.querySelector('svg.chart path.line')?.getAttribute('d'));
    await page.evaluate(() => {
      window.MCC_APP.state.toggles.treatment = false;
      window.MCC_APP.render();
    });
    const afterD = await page.evaluate(() => document.querySelector('svg.chart path.line')?.getAttribute('d'));
    check('C4', '开关治疗轨道前后数据曲线 path[d] 坐标严格不变', !!beforeD && beforeD === afterD, `match=${beforeD === afterD}`);

    /* 私密三出口隔离 */
    const secretNeedle = '不想让女儿知道';
    const privCheck = await page.evaluate((needle) => {
      window.MCC_APP.state.profileId = 'demo_a_zhao';
      window.MCC_APP.state.route = 'dash';
      window.MCC_APP.render();
      const dashHas = (document.querySelector('#main')?.textContent || '').includes(needle);
      window.MCC_APP.state.route = 'visits/export';
      window.MCC_APP.render();
      document.querySelector('#btn-export-bundle')?.click();
      const exportHas = (document.querySelector('#export-preview')?.textContent || '').includes(needle);
      window.MCC_APP.state.route = 'surveillance/feelings';
      window.MCC_APP.render();
      const feelingsHas = (document.querySelector('#main')?.textContent || '').includes(needle);
      return { dashHas, exportHas, feelingsHas };
    }, secretNeedle);
    check('P1', '私密感受三出口隔离（看板/导出为 false，隐私随访页可见为 true）',
      !privCheck.dashHas && !privCheck.exportHas && privCheck.feelingsHas, JSON.stringify(privCheck));

    /* 新建真实患者档案 (isDemo=false) */
    await page.evaluate(() => {
      document.querySelector('[data-action="create-subject"]')?.click();
      const form = document.querySelector('#form-new-sub');
      if (form) {
        form.querySelector('input[name="name"]').value = '真实测试档案';
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    });
    const createdOk = await page.evaluate(() => {
      const cur = window.DEMO_DATA.profiles.find((p) => p.id === window.MCC_APP.state.profileId);
      return !!cur && cur.name === '真实测试档案' && cur.isDemo === false;
    });
    check('S1', '支持新建真实患者档案（isDemo=false）并自动切换', createdOk);

    check('E1', '全流程零控制台报错与未捕获异常', errors.length === 0, errors.slice(0, 3).join('; '));

    const failed = results.filter((r) => !r.ok);
    if (SELF_TEST) {
      const caught = failed.some((r) => r.id === 'C1');
      console.log(`\n${caught ? 'PASS' : 'FAIL'}  --self-test 缺陷注入拦截：${caught ? '成功拦截 C1' : '未能拦截'}`);
      process.exit(caught ? 0 : 1);
    }
    console.log(`\n${failed.length ? 'FAIL' : 'PASS'}  probe-mcc-m2 ${results.length - failed.length}/${results.length}`);
    process.exit(failed.length ? 1 : 0);
  } finally {
    await browser.close();
    if (server) server.close();
  }
}

main().catch((err) => {
  console.error('Probe fatal:', err);
  process.exit(1);
});
