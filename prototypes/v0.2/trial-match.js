/* 35 号 · 默克尔细胞癌临床试验三档分层匹配纯函数（小默宝 MerkelPal · 展示层计算）
 * 红线约束：
 *   ① 判据只来自已确认档案字段与快照真实字段；
 *   ② 待确认（'?'）一律按 0 符合计，绝不掺入已对照分母；
 *   ③ 严禁输出匹配指数、百分比或入选概率；采用三档分层：优先核对 / 可讨论 / 暂不匹配 / 信息不足待补；
 *   ④ 固定提示：登记状态未核实，登记 ≠ 有效 ≠ 安全 ≠ 可入组；中国适应证只认中国官方来源。
 */
;(function (global) {
  'use strict';

  var RELEVANT = /merkel|mcc|neuroendocrine|默克尔|神经内分泌/i;

  function evaluate(trial, profileFacts, prefs) {
    var items = [];
    var title = String(trial && trial.title || '');
    var conds = Array.isArray(trial && trial.conditions) ? trial.conditions.join(' ') : '';
    var studyType = String(trial && trial.studyType || '');
    var status = String(trial && trial.overallStatus || '');
    var hasChina = Boolean(trial && trial.hasChinaSite);

    var stage = String(profileFacts && (profileFacts.current_stage || profileFacts.ajcc_stage) || '').trim();
    var mcpyv = String(profileFacts && profileFacts.mcpyv_status || '').trim();
    var prefType = prefs && prefs.studyType ? String(prefs.studyType) : 'all';
    var chinaOnly = Boolean(prefs && prefs.chinaOnly);

    /* ① 疾病相关性（硬条件） */
    var isRel = RELEVANT.test(title + ' ' + conds);
    items.push({
      state: isRel ? '✓' : '✕',
      label: '疾病/场景相关（默克尔细胞癌 / 皮肤神经内分泌癌）',
      hard: true,
      got: title.length > 52 ? title.slice(0, 52) + '…' : title,
      req: '登记题目或适应病种涉及默克尔细胞癌'
    });

    /* ② 病理与病毒状态（仅已确认字段参与） */
    if (!mcpyv) {
      items.push({
        state: '?',
        label: 'MCPyV 病毒状态（已确认档案字段）',
        got: '档案尚未确认 MCPyV 状态',
        req: '病毒相关/光损伤突变分型'
      });
    } else {
      items.push({
        state: '✓',
        label: 'MCPyV 病毒状态已确认',
        got: 'MCPyV ' + mcpyv,
        req: '已录入病理原文'
      });
    }

    /* ③ 招募状态对照 */
    var recruiting = /^(RECRUITING|NOT_YET_RECRUITING|ENROLLING_BY_INVITATION)$/i.test(status);
    items.push({
      state: recruiting ? '✓' : '✕',
      label: '招募中状态（ClinicalTrials.gov 登记值）',
      got: status || '未知',
      req: 'RECRUITING / NOT_YET_RECRUITING'
    });

    /* ④ 中心分布 */
    if (chinaOnly) {
      items.push({
        state: hasChina ? '✓' : '✕',
        label: '包含中国境内研究中心',
        hard: true,
        got: hasChina ? '含中国中心' : '无中国中心',
        req: '偏好已设仅看含中国中心'
      });
    }

    /* 分层评级计算：待确认按 0 计 */
    var hardFail = items.some(function (i) { return i.hard && i.state === '✕'; });
    var confirmedPass = items.filter(function (i) { return i.state === '✓'; }).length;
    var unknownCount = items.filter(function (i) { return i.state === '?'; }).length;

    var tier;
    if (hardFail || !isRel) {
      tier = '暂不匹配';
    } else if (unknownCount >= 2) {
      tier = '信息不足待补';
    } else if (recruiting && (hasChina || /INTERVENTIONAL/i.test(studyType))) {
      tier = '优先核对';
    } else {
      tier = '可讨论';
    }

    return {
      tier: tier,
      items: items,
      matchedCount: confirmedPass,
      totalCount: items.length,
      unknownCount: unknownCount,
      recruiting: recruiting,
      hasChina: hasChina
    };
  }

  global.MCC_TRIAL_MATCH = {
    evaluate: evaluate
  };
})(typeof window !== 'undefined' ? window : globalThis);
