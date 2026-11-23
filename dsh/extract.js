/**
 * 小默宝 MerkelPal · 文档 markdown → 候选指标抽取（按默克尔细胞癌 4 组 8 项核心指标定制；metricCode 对应 metric_defs.key）。
 *
 * 职责边界：只抄写，不判断。不输出分期/复发/严重度结论，只把原文的项目、数值、单位、日期抄成候选，等待逐条核对。
 */

const SUPERSCRIPT = { 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', 12: '¹²' };
const ENTITIES = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

function decodeEntities(text) {
  return String(text).replace(/&(?:lt|gt|amp|quot|#39|nbsp);/g, (entity) => ENTITIES[entity] ?? entity);
}

export function htmlTablesToPipes(markdown) {
  const source = String(markdown ?? '');
  if (!/<table/i.test(source)) return source;
  return source.replace(/<table[\s\S]*?<\/table>/gi, (table) => {
    const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const lines = [];
    for (const row of rows) {
      const cells = row.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) || [];
      const out = [];
      for (const cell of cells) {
        const openTag = (cell.match(/^<t[dh][^>]*>/i) || [''])[0];
        const span = Number((openTag.match(/colspan\s*=\s*["']?(\d+)/i) || [])[1] || 1);
        const text = cell
          .replace(/^<t[dh][^>]*>/i, '')
          .replace(/<\/t[dh]>$/i, '')
          .replace(/<[^>]+>/g, '')
          .replace(/\|/g, '/')
          .replace(/\s+/g, ' ')
          .trim();
        out.push(decodeEntities(text), ...Array(Math.max(0, span - 1)).fill(''));
      }
      if (out.length) lines.push(`| ${out.join(' | ')} |`);
    }
    if (!lines.length) return '';
    const columns = lines[0].split('|').length - 2;
    const separator = `| ${Array.from({ length: columns }, () => '---').join(' | ')} |`;
    return `\n${lines[0]}\n${separator}\n${lines.slice(1).join('\n')}\n`;
  });
}

/** 默克尔细胞癌 4 组 8 项核心监测指标别名表（与 metric_defs.key 对齐） */
export const METRIC_ALIASES = [
  // 排除项：避免易混淆生化/血细胞项误命中
  [/(?:糖化血红蛋白|HbA1c|平均血红蛋白|MCH|MCHC|肌酐清除率|尿肌酐|eGFR)/iu, null],
  [/(?:中性粒细胞百分比|中性粒细胞比率|NEUT%)/iu, null],

  // 默克尔细胞癌 8 项核心指标
  [/(?:神经元特异性烯醇化酶|神经特异性烯醇酶|NSE|\bNSE\b)/iu, 'NSE'],
  [/(?:MCPyV.*滴度|AMERK.*抗体|多瘤病毒抗体|MCPYV_TITER)/iu, 'MCPYV_TITER'],
  [/(?:乳酸脱氢酶|乳酸脱氢酶活力|\bLDH\b)/iu, 'LDH'],
  [/(?:谷丙转氨酶|丙氨酸氨基转移酶|\bALT\b|\bGPT\b)/iu, 'ALT'],
  [/(?:促甲状腺激素|促甲状腺素|\bTSH\b)/iu, 'TSH'],
  [/(?:中性粒细胞绝对值|中性粒细胞计数|绝对中性粒细胞|\bANC\b|\bNEUT#\b)/iu, 'ANC'],
  [/(?:irAE.*等级|免疫不良反应等级|irAE_GRADE)/iu, 'IRAE_GRADE'],
  [/(?:光防护.*评分|皮肤自查执行评分|SUN_PROTECT_SCORE)/iu, 'SUN_PROTECT_SCORE'],
];

export function normalizeAliases(raw) {
  const clean = String(raw || '').trim();
  for (const [re, code] of METRIC_ALIASES) {
    if (re.test(clean)) return code;
  }
  return null;
}

export function extractObservationCandidates(text, dateHint = null) {
  const cleanText = htmlTablesToPipes(text);
  const lines = cleanText.split('\n');
  const candidates = [];
  const dateRegex = /\b(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?)\b/;

  let currentDate = dateHint;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const dateMatch = line.match(dateRegex);
    if (dateMatch) {
      currentDate = dateMatch[1].replace(/年|月/g, '-').replace(/日/g, '');
    }

    if (line.includes('|')) {
      const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const namePart = parts[0];
        const valPart = parts[1];
        const code = normalizeAliases(namePart);
        if (code) {
          const numMatch = valPart.match(/[-+]?[0-9]*\.?[0-9]+/);
          if (numMatch) {
            candidates.push({
              confidence: 0.9,
              sourceLocator: `line:${i + 1}`,
              payload: {
                metricCode: code,
                matchedName: namePart,
                value: parseFloat(numMatch[0]),
                valueText: valPart,
                date: currentDate,
                unit: parts[2] || '',
                refLow: null,
                refHigh: null,
              }
            });
          }
        }
      }
    } else {
      for (const [re, code] of METRIC_ALIASES) {
        if (!code) continue;
        if (re.test(line)) {
          const numMatch = line.match(/(?:[:：=\s])\s*([-+]?[0-9]*\.?[0-9]+)/);
          if (numMatch) {
            candidates.push({
              confidence: 0.85,
              sourceLocator: `line:${i + 1}`,
              payload: {
                metricCode: code,
                matchedName: line.slice(0, 20),
                value: parseFloat(numMatch[1]),
                valueText: numMatch[1],
                date: currentDate,
                unit: '',
                refLow: null,
                refHigh: null,
              }
            });
            break;
          }
        }
      }
    }
  }
  return candidates;
}
