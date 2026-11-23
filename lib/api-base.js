/**
 * apiBase 定稿契约（小默宝 MerkelPal · 默克尔细胞癌工作台）。
 *
 * 页面统一拼 `${API_BASE}/api/xxx`：
 *   - 独立启动：API_BASE = ''        → `/api/bootstrap`
 *   - 宿主机内：API_BASE = '/api/mcc' → `/api/mcc/api/bootstrap`
 * 规则：
 *   ① 守卫只禁交界处重复 /api（以 `/api` 结尾非法），不禁包含 `/api`；
 *   ② 校验失败返回横幅对象，不裸 throw 白屏。
 */

export function normalizeApiBase(raw) {
  if (raw === undefined || raw === null) return '';
  let v = String(raw).trim();
  if (v === '' || v === '/') return '';
  if (!v.startsWith('/')) v = '/' + v;
  return v.replace(/\/+$/, '');
}

export function validateApiBase(raw) {
  const rawText = raw === undefined || raw === null ? '' : String(raw).trim();
  if (/^https?:\/\//i.test(rawText) || rawText.includes('://')) {
    return { ok: false, base: '', reason: 'API_BASE 只放挂载前缀，不放完整 URL（跨源会丢认证）' };
  }
  const base = normalizeApiBase(raw);
  if (/(^|\/)api$/.test(base)) {
    return { ok: false, base, reason: `API_BASE 以 /api 结尾会让拼出的路径出现 /api/api（当前 "${base}"）` };
  }
  if (/\s/.test(base)) return { ok: false, base, reason: 'API_BASE 不得含空白字符' };
  return { ok: true, base };
}

export function buildApiUrl(base, path) {
  const v = validateApiBase(base);
  if (!v.ok) throw new Error('apiBase 非法：' + v.reason);
  const p = path.startsWith('/') ? path : '/' + path;
  return v.base + p;
}

export function guardStartupApiBase(raw) {
  const v = validateApiBase(raw);
  if (v.ok) return { ok: true, base: v.base, banner: null };
  return {
    ok: false,
    base: '',
    banner: {
      title: '服务连接配置有问题',
      detail: v.reason,
      hint: '这通常不是你的操作问题；可以点「重新检查连接」，或把这段文字发给维护者。',
    },
  };
}

export function detectForm(apiBase) {
  return normalizeApiBase(apiBase) === '' ? 'standalone' : 'hosted';
}
