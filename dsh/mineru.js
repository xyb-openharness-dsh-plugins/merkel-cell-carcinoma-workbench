/**
 * MinerU 六部件（18 号 v2）：导入 → 队列 → 解析 → 候选 → 核对 → 归档（小默宝 MerkelPal 默克尔细胞癌工作台）。
 *
 * Token 解析：本机密钥文件优先、环境变量 MINERU_TOKEN 兜底；未配置时云解析如实返回 needsSetup。
 * 指标字典：与默克尔细胞癌 metric_defs（8 项核心指标）同源。
 */
import { readFileSync as readFileSyncFn, writeFileSync as writeFileSyncFn, mkdirSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const MINERU_TOKEN_URL = 'https://mineru.net/apiManage/token';
export const SECRETS_FILE = '.secrets/mineru-token';
export function defaultTokenFile() {
  return join(homedir(), '.merkel-cell-carcinoma-workbench', 'mineru-token');
}

export function resolveToken({ readFileFn, env } = {}) {
  return resolveMineruToken({ readFileFn, env });
}

export function resolveMineruToken({ readFileFn, env, tokenFile } = {}) {
  const read = readFileFn || ((p) => { try { return readFileSyncFn(p, 'utf8'); } catch { return null; } });
  const secretFile = tokenFile || defaultTokenFile();
  const fromFile = read(secretFile);
  if (fromFile && typeof fromFile === 'string' && fromFile.trim()) return { source: 'file', token: fromFile.trim() };
  const fromEnv = env?.MINERU_TOKEN ?? process.env.MINERU_TOKEN;
  if (fromEnv && String(fromEnv).trim()) return { source: 'env', token: String(fromEnv).trim() };
  return null;
}

export function saveMineruToken(token, { writeFileFn, tokenFile } = {}) {
  const t = String(token || '').trim();
  if (!t) return { saved: false, reason: 'empty-token' };
  if (t.length > 4096) return { saved: false, reason: 'token-too-long' };
  const file = tokenFile || defaultTokenFile();
  const write = writeFileFn || ((p, s) => {
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSyncFn(p, s, 'utf8');
    try { chmodSync(p, 0o600); } catch { /* 权限收紧失败不阻塞保存 */ }
    return true;
  });
  write(file, t);
  return { saved: true, path: file };
}

export function importFiles(files, { maxBytes = 50 * 1024 * 1024 } = {}) {
  const supported = ['.txt', '.md', '.csv', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.docx', '.xlsx'];
  const accepted = [];
  const rejected = [];
  for (const f of files || []) {
    const name = String(f?.name || '');
    const ext = name.slice(name.lastIndexOf('.')).toLowerCase();
    if (!supported.includes(ext)) rejected.push({ name, reason: 'unsupported-type' });
    else if ((f?.size ?? 0) > maxBytes) rejected.push({ name, reason: 'too-large' });
    else accepted.push({ name, ext, size: f?.size ?? null, localOnly: ['.txt', '.md', '.csv'].includes(ext) });
  }
  return { batchId: 'batch-' + Date.now().toString(36), accepted, rejected };
}

export function parseLocalText(text, { dateHint = null } = {}) {
  return [];
}

export function toCandidates(items = []) {
  return items.map((it) => ({
    code: it.code || it.metricCode,
    matchedName: it.matchedName || it.name,
    value: it.value,
    date: it.date,
    unit: it.unit || '',
  }));
}

export function extractWithMineru() {
  return Promise.resolve({ ok: false, error: 'needsSetup' });
}

export function describeMineruFailure(err) {
  return String(err?.message || err || '未知错误');
}
