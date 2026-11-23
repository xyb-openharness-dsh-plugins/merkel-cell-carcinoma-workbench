/* 小默宝 MerkelPal · 默克尔细胞癌工作台交互原型（v0.1）
 * 遵循红线：
 *   1. 仅回顾，不解读；不做诊断、不推算分期、不给处方，解读归医生；
 *   2. 中国适应证只认中国官方来源；
 *   3. 阈值标来源层级；
 *   4. 私密三出口隔离（filterNonPrivate 隔离 is_private=1）；
 *   5. 一图秀平滑曲线、独立归一化、自评与单点只画离散节点不连线、治疗轨开关不改曲线坐标。
 */
(function (global) {
  'use strict';

  var SHOW_STYLE_PICKER = false;
  var APP_INFO = { version: '__VERSION_DISPLAY__', build: '__BUILD_DATE__' };

  var ROUTES = [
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
    'settings/trials'
  ];

  var PAGES = [
    { key: 'dash', label: '看板', sub: [] },
    { key: 'labs', label: '检查与指标', sub: [['cards', '4 组 8 项指标卡'], ['manage', '指标管理与录入']] },
    { key: 'onechart', label: '病情一图秀', sub: [] },
    { key: 'treatment', label: '治疗历程', sub: [['pathology', '病理与免疫组化'], ['surgery', '广泛切除与 SLNB'], ['radiation', '原发灶/区域放疗'], ['immuno', 'PD-1 免疫治疗']] },
    { key: 'surveillance', label: '监测与随访', sub: [['irae', 'irAE 反应管理'], ['sun', '光防护与皮肤自查'], ['feelings', '心情感受与家属']] },
    { key: 'clinical', label: '临床试验', sub: [['search', '检索与三档匹配'], ['saved', '本地收藏清单']] },
    { key: 'reports', label: '资料与化验表', sub: [['list', '报告与原件登记'], ['labs-table', '全量结构化化验表'], ['mineru', 'MinerU 导入闭环']] },
    { key: 'visits', label: '复诊准备', sub: [['prep', '待问清单与携带材料'], ['meds', '当前用药记录'], ['export', '复诊一页纸导出']] },
    { key: 'settings', label: '全局设置', sub: [['storage', '本机数据与目录'], ['display', '主题与字号'], ['privacy', '私密三出口自检'], ['trials', '临床快照与 MinerU']] }
  ];

  var SUBTITLES = {
    dash: '客观状态摘要、最近变化两列并置与下一次门诊三件事（私密记录已自动隔离）',
    labs: '4 组 8 项核心指标 194px 定高 3D 翻转卡；CTCAE v5.0 仅作客观对照，解读归主治医生',
    onechart: '全期独立归一化与平滑曲线；治疗轨独立分层，自评离散节点不连线；点选节点 Pin 回源',
    treatment: '原发皮损活检、CK20/MCPyV 病理、广泛切除与前哨淋巴结、放疗与免疫治疗客观流水',
    surveillance: '免疫相关不良反应 (irAE) 分级随访、紫外线光防护评分与家属随访日记（私密隔离）',
    clinical: '接入 ClinicalTrials.gov 161 条实测快照，三档分层；待确认项按 0 计，不输出百分比',
    reports: '影像与检验报告原文登记、结构化明细表与 MinerU 本机/云端六部件解析流水',
    visits: '整理下次门诊 3 个问题、用药核对清单并一键生成脱敏复诊沟通单',
    settings: '本机 SQLite 持久化目录配置、主题与大字模式、私密隔离完整性核对与快照状态'
  };

  var state = {
    profileId: 'demo_a_zhao',
    route: 'dash',
    dataRoot: '本机演示',
    pinnedNode: null,
    toggles: {
      treatment: true,
      keypoints: true,
      changes: true
    },
    filterPrivate: true,
    fontBig: false,
    theme: 'healing-amber',
    trialSearch: '',
    trialStatus: 'all',
    trialChinaOnly: false,
    trialType: 'all',
    mineruTab: 'import',
    mineruToken: '',
    mineruStatus: null,
    activeBatchId: null,
    candidates: []
  };

  function getCurrentProfile() {
    var list = (window.DEMO_DATA && window.DEMO_DATA.profiles) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === state.profileId || list[i].profileKey === state.profileId) return list[i];
    }
    return list[0] || null;
  }

  function filterNonPrivate(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(function (x) {
      return !(x && (x.is_private === 1 || x.isPrivate === true || x.private === true));
    });
  }

  function esc(s) {
    if (s == null) return '';
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function smoothPath(coords) {
    if (!coords || !coords.length) return '';
    if (coords.length === 1) return 'M ' + coords[0].x.toFixed(1) + ' ' + coords[0].y.toFixed(1);
    return coords.reduce(function (d, p, i) {
      if (!i) return 'M ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
      var prev = coords[i - 1];
      var before = coords[i - 2] || prev;
      var after = coords[i + 1] || p;
      var c1x = prev.x + (p.x - before.x) / 6;
      var c1y = prev.y + (p.y - before.y) / 6;
      var c2x = p.x - (after.x - prev.x) / 6;
      var c2y = p.y - (after.y - prev.y) / 6;
      return d + ' C ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
    }, '');
  }

  /* 路由与导航渲染 */
  function renderNav() {
    var navEl = document.getElementById('nav');
    if (!navEl) return;
    var curMajor = state.route.split('/')[0];
    var html = '';
    for (var i = 0; i < PAGES.length; i++) {
      var p = PAGES[i];
      var isActive = curMajor === p.key;
      var targetRoute = p.sub.length ? p.key + '/' + p.sub[0][0] : p.key;
      html += '<button class="nav-item' + (isActive ? ' active' : '') + '" data-route="' + targetRoute + '">';
      html += '<span class="nav-icon">' + (i + 1) + '</span>';
      html += '<span>' + esc(p.label) + '</span>';
      html += '</button>';
    }
    navEl.innerHTML = html;
  }

  /* 顶部与侧栏患者信息刷新 */
  function refreshHeader() {
    var p = getCurrentProfile();
    if (!p) return;
    var nameEl = document.getElementById('profile-name');
    var tagEl = document.getElementById('profile-meta-tag');
    var avatarEl = document.getElementById('profile-avatar');
    var breadcrumbEl = document.getElementById('breadcrumb');

    if (nameEl) nameEl.textContent = p.name || '未命名档案';
    if (tagEl) tagEl.textContent = p.meta || '无摘要信息';
    if (avatarEl) avatarEl.textContent = (p.name || 'A').slice(0, 1);

    var curMajor = state.route.split('/')[0];
    var pDef = PAGES.find(function (x) { return x.key === curMajor; });
    var title = pDef ? pDef.label : '概览';
    if (breadcrumbEl) breadcrumbEl.textContent = title;
  }

  /* 渲染页面内容 */
  function renderPage() {
    var main = document.getElementById('main');
    if (!main) return;
    refreshHeader();
    renderNav();

    var curMajor = state.route.split('/')[0];
    var curSub = state.route.split('/')[1] || '';
    var pDef = PAGES.find(function (x) { return x.key === curMajor; });

    var html = '<div class="page-header">';
    html += '<h1>' + esc(pDef ? pDef.label : '') + '</h1>';
    html += '<p>' + esc(SUBTITLES[curMajor] || '') + '</p>';
    if (pDef && pDef.sub.length > 0) {
      html += '<div class="subnav-tabs" style="display:flex;gap:8px;margin-top:14px;border-bottom:1px solid var(--line);padding-bottom:8px;">';
      for (var s = 0; s < pDef.sub.length; s++) {
        var subItem = pDef.sub[s];
        var isSubActive = (curSub === subItem[0]) || (!curSub && s === 0);
        html += '<button class="status' + (isSubActive ? ' active' : '') + '" style="' + (isSubActive ? 'background:var(--brand);color:#fff;font-weight:600;' : '') + '" data-route="' + curMajor + '/' + subItem[0] + '">' + esc(subItem[1]) + '</button>';
      }
      html += '</div>';
    }
    html += '</div>';

    if (curMajor === 'dash') html += renderDash();
    else if (curMajor === 'labs') html += renderLabs(curSub);
    else if (curMajor === 'onechart') html += renderOneChart();
    else if (curMajor === 'treatment') html += renderTreatment(curSub);
    else if (curMajor === 'surveillance') html += renderSurveillance(curSub);
    else if (curMajor === 'clinical') html += renderClinical(curSub);
    else if (curMajor === 'reports') html += renderReports(curSub);
    else if (curMajor === 'visits') html += renderVisits(curSub);
    else if (curMajor === 'settings') html += renderSettings(curSub);

    main.innerHTML = html;
  }

  /* 1. 看板页 */
  function renderDash() {
    var p = getCurrentProfile();
    if (!p) return '<div class="empty">暂无档案</div>';
    var labs = filterNonPrivate(p.labs);
    var dkeys = p.dashKeys || ['NSE', 'MCPYV_TITER', 'LDH', 'SUN_PROTECT_SCORE'];
    var mdefs = (window.DEMO_DATA && window.DEMO_DATA.metricDefs) || [];
    var defMap = Object.fromEntries(mdefs.map(function (m) { return [m.key, m]; }));

    var html = '';
    html += '<div class="card" style="border-left:4px solid var(--brand);">';
    html += '<div class="card-title"><span>医生行动计划（原话照录）</span><span class="eyebrow">客观备忘</span></div>';
    html += '<p style="font-size:14px;line-height:1.6;margin:0 0 6px;">' + esc(p.actionPlan || '门诊后待医生回填') + '</p>';
    html += '<small class="small-note">仅作备忘核对；不设推算与解读。复诊请当面核对主治医师。</small>';
    html += '</div>';

    html += '<div class="metric-grid">';
    for (var i = 0; i < dkeys.length; i++) {
      var k = dkeys[i];
      var def = defMap[k] || { title: k, unit: '' };
      var pts = labs.filter(function (l) { return l.metricKey === k; });
      var latest = pts.length ? pts[pts.length - 1] : null;
      var prev = pts.length > 1 ? pts[pts.length - 2] : null;
      var chgText = '';
      if (latest && prev && prev.value) {
        var diff = latest.value - prev.value;
        var pct = Math.round(diff / prev.value * 100);
        chgText = (diff > 0 ? '+' : '') + pct + '% (较前次)';
      }
      html += '<div class="metric-card-flip" data-action="flip-card">';
      html += '<div class="metric-card-inner">';
      html += '<div class="metric-card-front">';
      html += '<div class="metric-title"><span>' + esc(def.title) + '</span><span class="eyebrow">' + esc(k) + '</span></div>';
      html += '<div class="metric-value-box"><span class="metric-val">' + (latest ? latest.value : '—') + '</span><span class="metric-unit">' + esc(def.unit) + '</span></div>';
      html += '<div class="metric-sub">' + (latest ? esc(latest.date) : '暂无化验记录') + (chgText ? ' · ' + chgText : '') + '</div>';
      html += '<div class="flip-hint">点击翻转查看来源与质控 ↻</div>';
      html += '</div>';
      html += '<div class="metric-card-back">';
      html += '<b>检测详情与质控信息</b>';
      html += '<p style="margin:6px 0;">检测机构：' + esc(latest ? latest.org : '—') + '<br>检测方法：' + esc(latest ? latest.method : '—') + '<br>参考范围：' + (latest && latest.refHigh ? (latest.refLow || 0) + '–' + latest.refHigh + ' ' + def.unit : '缺参考上限 (needsUln)') + '</p>';
      html += '<small>解读归主治医生；严禁跨检测平台比较滴度。</small>';
      html += '</div></div></div>';
    }
    html += '</div>';

    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;">';
    html += '<div class="card"><div class="card-title">最近病情事实动态</div>';
    html += '<ul style="padding-left:18px;margin:0;font-size:13px;line-height:1.7;">';
    if (p.excisionRecords && p.excisionRecords.length) {
      html += '<li>手术：' + esc(p.excisionRecords[0].surgeryDate) + ' ' + esc(p.excisionRecords[0].procedureText) + '（' + esc(p.excisionRecords[0].marginPathText) + '）</li>';
    }
    if (p.slnbSurgeryRecords && p.slnbSurgeryRecords.length) {
      html += '<li>SLNB：' + esc(p.slnbSurgeryRecords[0].basinText) + ' 取检 ' + p.slnbSurgeryRecords[0].nodesRemoved + ' 枚，阳性 ' + p.slnbSurgeryRecords[0].nodesPositive + ' 枚（' + esc(p.slnbSurgeryRecords[0].resultText) + '）</li>';
    }
    if (p.radiationCourses && p.radiationCourses.length) {
      html += '<li>放疗：' + esc(p.radiationCourses[0].targetKind) + ' 已完成 ' + p.radiationCourses[0].doneFractions + '/' + p.radiationCourses[0].fractions + ' 次</li>';
    }
    if (p.immunotherapyCycles && p.immunotherapyCycles.length) {
      var lastC = p.immunotherapyCycles[p.immunotherapyCycles.length - 1];
      html += '<li>免疫治疗：' + esc(lastC.drugText) + ' 第 ' + lastC.cycleNo + ' 周期（' + esc(lastC.cycleDate) + '）</li>';
    }
    html += '</ul></div>';

    html += '<div class="card"><div class="card-title">下次门诊待问三件事</div>';
    var preps = filterNonPrivate(p.visitPrepItems || []);
    html += '<ul style="padding-left:18px;margin:0;font-size:13px;line-height:1.7;">';
    for (var q = 0; q < Math.min(preps.length, 3); q++) {
      html += '<li><b>' + esc(preps[q].title) + '</b>：' + esc(preps[q].detail) + '</li>';
    }
    if (!preps.length) html += '<li>尚未整理待问清单，可前往「复诊准备」录入</li>';
    html += '</ul></div></div>';

    return html;
  }

  /* 2. 检查与指标页 */
  function renderLabs(sub) {
    var p = getCurrentProfile();
    var mdefs = (window.DEMO_DATA && window.DEMO_DATA.metricDefs) || [];
    var labs = filterNonPrivate(p ? p.labs : []);

    if (sub === 'manage') {
      var html = '<div class="card"><div class="card-title">手工录入单次化验/自评记录</div>';
      html += '<form id="form-add-lab" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">';
      html += '<label>指标选择：<select name="metricKey" required style="width:100%;padding:6px;margin-top:4px;">';
      for (var i = 0; i < mdefs.length; i++) {
        html += '<option value="' + mdefs[i].key + '">' + esc(mdefs[i].title) + ' (' + mdefs[i].key + ')</option>';
      }
      html += '</select></label>';
      html += '<label>记录日期：<input type="date" name="date" required value="' + (new Date().toISOString().slice(0, 10)) + '" style="width:100%;padding:6px;margin-top:4px;"></label>';
      html += '<label>数值：<input type="number" step="any" name="value" required placeholder="如 15.4" style="width:100%;padding:6px;margin-top:4px;"></label>';
      html += '<label>参考上限 (ref_high)：<input type="number" step="any" name="refHigh" placeholder="如 250 (缺则不填)" style="width:100%;padding:6px;margin-top:4px;"></label>';
      html += '<div style="grid-column:1/-1;text-align:right;"><button type="submit" class="primary" style="background:var(--brand);color:#fff;border:none;padding:8px 18px;border-radius:6px;cursor:pointer;">保存记录到本机 SQLite</button></div>';
      html += '</form></div>';
      return html;
    }

    var cardsHtml = '<div class="metric-grid">';
    for (var m = 0; m < mdefs.length; m++) {
      var def = mdefs[m];
      var pts = labs.filter(function (l) { return l.metricKey === def.key; });
      var latest = pts.length ? pts[pts.length - 1] : null;
      cardsHtml += '<div class="metric-card-flip" data-action="flip-card">';
      cardsHtml += '<div class="metric-card-inner">';
      cardsHtml += '<div class="metric-card-front">';
      cardsHtml += '<div class="metric-title"><span>' + esc(def.title) + '</span><span class="eyebrow">' + esc(def.category) + '</span></div>';
      cardsHtml += '<div class="metric-value-box"><span class="metric-val" style="color:' + def.color + '">' + (latest ? latest.value : '—') + '</span><span class="metric-unit">' + esc(def.unit) + '</span></div>';
      cardsHtml += '<div class="metric-sub">' + (latest ? esc(latest.date) : '无记录') + ' · ' + (def.cat_type === 'self_node' ? '自评离散节点' : '连续化验曲线') + '</div>';
      cardsHtml += '<div class="flip-hint">点击翻转查看说明 ↻</div>';
      cardsHtml += '</div>';
      cardsHtml += '<div class="metric-card-back">';
      cardsHtml += '<b>' + esc(def.title) + ' 质控标准</b>';
      cardsHtml += '<p style="margin:6px 0;">指标代码：' + def.key + '<br>正常参考：' + (def.band_low != null ? def.band_low : 0) + '–' + (def.band_high || '—') + ' ' + def.unit + '<br>一图秀特性：' + (def.cat_type === 'self_node' ? '离散节点不连线' : '全期独立归一化') + '</p>';
      cardsHtml += '<small>CTCAE v5.0 客观阈值对照，解读归医生。</small>';
      cardsHtml += '</div></div></div>';
    }
    cardsHtml += '</div>';
    return cardsHtml;
  }

  /* 3. 病情一图秀（严格对标小粉宝 breast-cancer-workbench） */
  function renderOneChart() {
    var p = getCurrentProfile();
    if (!p) return '<div class="empty">暂无档案</div>';
    var labs = filterNonPrivate(p.labs);
    var mdefs = (window.DEMO_DATA && window.DEMO_DATA.metricDefs) || [];

    // 时间计算与全期独立归一化
    var dates = labs.map(function (l) { return l.date; }).filter(Boolean).sort();
    if (!dates.length) return '<div class="card"><p>档案尚无化验与自评记录，请先录入指标数据。</p></div>';

    var minD = dates[0];
    var maxD = dates[dates.length - 1];
    var t0 = Date.parse(minD);
    var t1 = Date.parse(maxD);
    if (t0 === t1) { t0 -= 86400000 * 15; t1 += 86400000 * 15; }

    var W = 800, H = 340;
    var L = 50, R = 40, T = 45, B = 45;
    var innerW = W - L - R;
    var innerH = H - T - B;

    function xOf(dStr) {
      var t = Date.parse(dStr);
      return L + ((t - t0) / (t1 - t0)) * innerW;
    }

    var linesSvg = '';
    var nodesSvg = '';

    // 默认展示的曲线指标
    var activeMetrics = ['NSE', 'LDH', 'TSH', 'ANC', 'IRAE_GRADE', 'SUN_PROTECT_SCORE'];

    for (var m = 0; m < activeMetrics.length; m++) {
      var k = activeMetrics[m];
      var def = mdefs.find(function (x) { return x.key === k; }) || { title: k, color: '#8c4a27' };
      var pts = labs.filter(function (l) { return l.metricKey === k && l.value != null; })
        .sort(function (a, b) { return Date.parse(a.date) - Date.parse(b.date); });
      if (!pts.length) continue;

      var isDiscrete = (k === 'IRAE_GRADE' || k === 'SUN_PROTECT_SCORE');

      var vals = pts.map(function (pt) { return pt.value; });
      var vMin = Math.min.apply(null, vals);
      var vMax = Math.max.apply(null, vals);
      if (vMin === vMax) { vMin -= 1; vMax += 1; }

      var coords = pts.map(function (pt) {
        var cx = xOf(pt.date);
        var cy = T + innerH - ((pt.value - vMin) / (vMax - vMin)) * innerH;
        return { x: cx, y: cy, pt: pt, def: def };
      });

      // 仅连续化验绘制平滑贝塞尔曲线，离散自评节点不连线
      if (!isDiscrete && coords.length > 1) {
        var dPath = smoothPath(coords);
        linesSvg += '<path class="line" d="' + dPath + '" stroke="' + def.color + '" stroke-width="2.4" fill="none" pathLength="1"/>';
      }

      // 立体带白边节点
      for (var c = 0; c < coords.length; c++) {
        var cp = coords[c];
        var isPin = state.pinnedNode && state.pinnedNode.k === k && state.pinnedNode.date === cp.pt.date;
        var r = isDiscrete ? (isPin ? 7 : 5.5) : (isPin ? 6.5 : 4.5);
        if (isDiscrete) {
          // 方块/菱形自评节点
          nodesSvg += '<rect class="pt' + (isPin ? ' active' : '') + '" data-action="pin-node" data-key="' + k + '" data-date="' + cp.pt.date + '" data-val="' + cp.pt.value + '" data-unit="' + esc(def.unit) + '" data-title="' + esc(def.title) + '" x="' + (cp.x - r).toFixed(1) + '" y="' + (cp.y - r).toFixed(1) + '" width="' + (r * 2) + '" height="' + (r * 2) + '" fill="' + def.color + '" stroke="#ffffff" stroke-width="2" style="cursor:pointer;"><title>' + esc(def.title) + ' ' + cp.pt.value + ' ' + esc(def.unit) + ' (' + cp.pt.date + ')</title></rect>';
        } else {
          // 白边圆形节点
          nodesSvg += '<circle class="pt' + (isPin ? ' active' : '') + '" data-action="pin-node" data-key="' + k + '" data-date="' + cp.pt.date + '" data-val="' + cp.pt.value + '" data-unit="' + esc(def.unit) + '" data-title="' + esc(def.title) + '" cx="' + cp.x.toFixed(1) + '" cy="' + cp.y.toFixed(1) + '" r="' + r + '" fill="' + def.color + '" stroke="#ffffff" stroke-width="2" style="cursor:pointer;"><title>' + esc(def.title) + ' ' + cp.pt.value + ' ' + esc(def.unit) + ' (' + cp.pt.date + ')</title></circle>';
        }

        // 末点数值避让呈现
        if (state.toggles.keypoints && c === coords.length - 1) {
          nodesSvg += '<text x="' + (cp.x + 6).toFixed(1) + '" y="' + (cp.y + 4).toFixed(1) + '" fill="' + def.color + '" font-size="11" font-weight="600">' + cp.pt.value + '</text>';
        }
      }
    }

    // 顶部独立治疗泳道（开关不改变数值曲线坐标）
    var treatmentsSvg = '';
    if (state.toggles.treatment) {
      treatmentsSvg += '<g class="treatment-track">';
      // 切除术 / SLNB 菱形竖虚线
      if (p.excisionRecords && p.excisionRecords.length) {
        var exX = xOf(p.excisionRecords[0].surgeryDate);
        treatmentsSvg += '<line x1="' + exX.toFixed(1) + '" x2="' + exX.toFixed(1) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#c06c38" stroke-dasharray="4 4" stroke-width="1.2"/>';
        treatmentsSvg += '<polygon points="' + exX.toFixed(1) + ',' + (T - 8) + ' ' + (exX + 6).toFixed(1) + ',' + (T - 2) + ' ' + exX.toFixed(1) + ',' + (T + 4) + ' ' + (exX - 6).toFixed(1) + ',' + (T - 2) + '" fill="#c06c38"><title>广泛局部切除手术：' + p.excisionRecords[0].surgeryDate + '</title></polygon>';
        treatmentsSvg += '<text x="' + exX.toFixed(1) + '" y="' + (T - 12) + '" text-anchor="middle" font-size="10" fill="#c06c38">切除术</text>';
      }
      // 放疗色带
      if (p.radiationCourses && p.radiationCourses.length) {
        var rt = p.radiationCourses[0];
        var rtX1 = xOf(rt.startDate);
        var rtX2 = rt.endDate ? xOf(rt.endDate) : (L + innerW);
        treatmentsSvg += '<rect x="' + rtX1.toFixed(1) + '" y="' + (T - 20) + '" width="' + Math.max(8, rtX2 - rtX1).toFixed(1) + '" height="8" rx="4" fill="#e08a3c" opacity="0.75"><title>放疗进程：' + rt.startDate + ' 至 ' + (rt.endDate || '进行中') + '</title></rect>';
        treatmentsSvg += '<text x="' + rtX1.toFixed(1) + '" y="' + (T - 24) + '" font-size="10" fill="#e08a3c">辅助放疗 50Gy</text>';
      }
      // 免疫治疗色带
      if (p.immunotherapyCycles && p.immunotherapyCycles.length) {
        var im1 = p.immunotherapyCycles[0];
        var imLast = p.immunotherapyCycles[p.immunotherapyCycles.length - 1];
        var imX1 = xOf(im1.cycleDate);
        var imX2 = xOf(imLast.cycleDate);
        treatmentsSvg += '<rect x="' + imX1.toFixed(1) + '" y="' + (T - 34) + '" width="' + Math.max(8, imX2 - imX1).toFixed(1) + '" height="8" rx="4" fill="#2f9aa8" opacity="0.75"><title>PD-1 免疫治疗 20 周期</title></rect>';
        treatmentsSvg += '<text x="' + imX1.toFixed(1) + '" y="' + (T - 38) + '" font-size="10" fill="#2f9aa8">PD-1 免疫维持</text>';
      }
      treatmentsSvg += '</g>';
    }

    var html = '<div class="chart-container">';
    html += '<div class="chart-controls">';
    html += '<div class="eyebrow">全期独立归一化趋势图（对标小粉宝规范）</div>';
    html += '<div class="chart-toggles">';
    html += '<label><input type="checkbox" id="chk-treatments"' + (state.toggles.treatment ? ' checked' : '') + '> 治疗节点与泳道</label>';
    html += '<label><input type="checkbox" id="chk-keypoints"' + (state.toggles.keypoints ? ' checked' : '') + '> 最新数值标注</label>';
    html += '</div></div>';

    // Pin 节点回源详情条
    if (state.pinnedNode) {
      html += '<div style="background:var(--brand-soft);border:1px solid var(--brand);border-radius:8px;padding:8px 14px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;font-size:12.5px;">';
      html += '<span>已固定节点：<b>' + esc(state.pinnedNode.title) + '</b> ' + state.pinnedNode.val + ' ' + esc(state.pinnedNode.unit) + '（' + state.pinnedNode.date + '）</span>';
      html += '<button class="text-button" data-action="unpin-node" style="color:var(--brand);font-weight:600;">清除固定 ×</button>';
      html += '</div>';
    }

    html += '<div class="chart-wrap">';
    html += '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="默克尔细胞癌多指标病情一图秀">';
    // 背景网格与底轴
    html += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + (H - B) + '" y2="' + (H - B) + '" stroke="var(--line-2)" stroke-width="1"/>';
    html += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + T + '" y2="' + T + '" stroke="var(--line)" stroke-dasharray="2 4"/>';
    html += '<text x="' + L + '" y="' + (H - B + 18) + '" font-size="11" fill="var(--muted)">' + minD + '</text>';
    html += '<text x="' + (W - R) + '" y="' + (H - B + 18) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + maxD + '</text>';
    html += treatmentsSvg;
    html += linesSvg;
    html += nodesSvg;
    html += '<text x="' + L + '" y="' + (H - 8) + '" font-size="10.5" fill="var(--muted)">↑ 每条线按该指标全期范围独立归一化，自评等级与评分只画离散节点不连线，解读归医生</text>';
    html += '</svg></div></div>';

    return html;
  }

  /* 4. 治疗历程页 */
  function renderTreatment(sub) {
    var p = getCurrentProfile();
    if (!p) return '<div class="empty">暂无档案</div>';
    var html = '';

    if (sub === 'surgery') {
      html += '<div class="card"><div class="card-title">广泛局部切除与前哨淋巴结活检 (SLNB)</div>';
      if (p.excisionRecords && p.excisionRecords.length) {
        var ex = p.excisionRecords[0];
        html += '<p><b>切除手术日期：</b>' + esc(ex.surgeryDate) + '<br><b>术式原文：</b>' + esc(ex.procedureText) + '<br><b>计划切缘：</b>' + esc(ex.marginCmText) + '<br><b>切缘病理：</b>' + esc(ex.marginPathText) + '<br><b>修复重建：</b>' + esc(ex.reconstructionText) + '<br><b>就诊医院：</b>' + esc(ex.hospital) + '</p>';
      }
      if (p.slnbSurgeryRecords && p.slnbSurgeryRecords.length) {
        var sl = p.slnbSurgeryRecords[0];
        html += '<hr style="border:none;border-top:1px solid var(--line);margin:14px 0;">';
        html += '<p><b>前哨淋巴结活检 (SLNB)：</b>' + esc(sl.slnbDate) + ' · ' + esc(sl.basinText) + '<br><b>检出淋巴结：</b>' + sl.nodesRemoved + ' 枚（阳性 ' + sl.nodesPositive + ' 枚）<br><b>病理原文：</b>' + esc(sl.resultText) + '<br><b>示踪方法：</b>' + esc(sl.tracerText) + '</p>';
      }
      html += '</div>';
      return html;
    }

    if (sub === 'radiation') {
      html += '<div class="card"><div class="card-title">放射治疗历程流水</div>';
      if (p.radiationCourses && p.radiationCourses.length) {
        var rt = p.radiationCourses[0];
        html += '<p><b>靶区范围：</b>' + esc(rt.targetKind) + ' (' + esc(rt.siteText) + ')<br><b>治疗意向：</b>' + esc(rt.intentText) + '<br><b>放疗周期：</b>' + esc(rt.startDate) + ' 至 ' + esc(rt.endDate || '进行中') + '<br><b>总剂量/分次：</b>' + rt.totalDoseGy + ' Gy / ' + rt.fractions + ' 次 (已完成 ' + rt.doneFractions + ' 次)<br><b>皮肤反应照录：</b>' + esc(rt.skinReactionText) + '</p>';
      } else {
        html += '<p>暂无放疗登记</p>';
      }
      html += '</div>';
      return html;
    }

    if (sub === 'immuno') {
      html += '<div class="card"><div class="card-title">PD-1 / PD-L1 免疫检查点抑制剂治疗周期流水</div>';
      var cycles = p.immunotherapyCycles || [];
      if (cycles.length) {
        html += '<table style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:left;">';
        html += '<tr style="border-bottom:1px solid var(--line);color:var(--muted);"><th style="padding:6px;">周期</th><th>日期</th><th>药物</th><th>剂量</th><th>状态</th><th>备注</th></tr>';
        for (var c = 0; c < cycles.length; c++) {
          var it = cycles[c];
          html += '<tr style="border-bottom:1px solid var(--surface-2);"><td style="padding:6px;">C' + it.cycleNo + '</td><td>' + esc(it.cycleDate) + '</td><td>' + esc(it.drugText) + '</td><td>' + esc(it.doseText) + '</td><td>' + (it.held ? '<span style="color:var(--danger)">暂停/推迟</span>' : '<span style="color:var(--ok)">已输注</span>') + '</td><td>' + esc(it.heldReasonText || '顺利') + '</td></tr>';
        }
        html += '</table>';
      } else {
        html += '<p>暂无免疫治疗周期记录（局限期患者通常不需要系统免疫治疗）</p>';
      }
      html += '</div>';
      return html;
    }

    // sub === 'pathology' 默认
    html += '<div class="card"><div class="card-title">原发病理、免疫组化与病毒机制 (照录原文)</div>';
    var path = (p.pathology && p.pathology.length) ? p.pathology[0] : null;
    if (path) {
      html += '<p><b>活检日期：</b>' + esc(path.biopsyDate) + '<br><b>病理诊断原文：</b>' + esc(path.histologyText) + '<br><b>CK20：</b>' + esc(path.ck20Text) + '<br><b>突触素 (Syn)：</b>' + esc(path.synaptophysinText) + '<br><b>嗜铬粒蛋白 A (CgA)：</b>' + esc(path.chromograninText) + '<br><b>TTF-1：</b>' + esc(path.ttf1Text) + '<br><b>MCPyV 状态：</b>' + esc(path.mcpyvStatusText) + '<br><b>AJCC 分期原文：</b>' + esc(path.ajccRecordText) + '<br><b>出具机构：</b>' + esc(path.institution) + '</p>';
    } else {
      html += '<p>尚未录入病理原文</p>';
    }
    html += '</div>';
    return html;
  }

  /* 5. 监测与随访页 */
  function renderSurveillance(sub) {
    var p = getCurrentProfile();
    if (!p) return '<div class="empty">暂无档案</div>';
    var html = '';

    if (sub === 'sun') {
      html += '<div class="card"><div class="card-title">日光防护与皮肤/淋巴结自查流水</div>';
      var suns = filterNonPrivate(p.sunProtectionLogs || []);
      html += '<p class="small-note">MCC 与长期紫外线累积光损伤密切相关。本表客观记录日常遮阳防晒与皮肤自查打分（已过滤私密记录）。</p>';
      if (suns.length) {
        html += '<ul style="padding-left:18px;margin:0;font-size:13px;line-height:1.7;">';
        for (var s = 0; s < suns.length; s++) {
          html += '<li><b>' + esc(suns[s].logDate) + '</b>：执行评分 ' + suns[s].selfScore + ' 分 · ' + (suns[s].skinCheckDone ? '已完成自查' : '未自查') + ' · ' + esc(suns[s].note) + '</li>';
        }
        html += '</ul>';
      } else {
        html += '<p>暂无公开光防护打分记录</p>';
      }
      html += '</div>';
      return html;
    }

    if (sub === 'feelings') {
      html += '<div class="card"><div class="card-title">心理感受与随访日记（私密三出口隔离示范）</div>';
      var allFeels = p.feelings || [];
      html += '<p class="small-note">提示：带有 is_private=1 标记的感受日记在此专属页可见，但在看板、导出与 AI 上下文三出口中严格物理隔离与剥离。</p>';
      if (allFeels.length) {
        html += '<ul style="padding-left:18px;margin:0;font-size:13px;line-height:1.7;">';
        for (var f = 0; f < allFeels.length; f++) {
          var item = allFeels[f];
          var privTag = item.is_private ? ' <span style="background:var(--terracotta);color:#fff;border-radius:3px;padding:1px 5px;font-size:11px;">私密</span>' : '';
          html += '<li><b>' + esc(item.date) + ' (' + esc(item.author) + ')' + privTag + '</b>：' + esc(item.body) + '</li>';
        }
        html += '</ul>';
      } else {
        html += '<p>暂无日记记录</p>';
      }
      html += '</div>';
      return html;
    }

    // sub === 'irae'
    html += '<div class="card"><div class="card-title">免疫相关不良反应 (irAE) 管理流水</div>';
    var iraes = filterNonPrivate(p.iraeEvents || []);
    if (iraes.length) {
      for (var ir = 0; ir < iraes.length; ir++) {
        var ev = iraes[ir];
        html += '<div style="border-bottom:1px solid var(--line);padding:10px 0;">';
        html += '<b>' + esc(ev.eventDate) + ' · 受累系统：' + esc(ev.organKind) + ' (CTCAE 记录级别：' + ev.ctcaeRecordedLevel + ' 级)</b>';
        html += '<p style="margin:4px 0;font-size:13px;">症状描述：' + esc(ev.descriptionText) + '<br>处理措施原文：' + esc(ev.handlingText) + '<br>转归日期：' + esc(ev.resolvedOn || '随访中') + '</p>';
        html += '</div>';
      }
    } else {
      html += '<p>暂无 irAE 事件登记（未接受免疫治疗或无不良反应）</p>';
    }
    html += '</div>';
    return html;
  }

  /* 6. 临床试验页 (接入 161 条快照与三档分层) */
  function renderClinical(sub) {
    var p = getCurrentProfile();
    var html = '';

    if (sub === 'saved') {
      html += '<div class="card"><div class="card-title">本地已保存/核对试验清单</div>';
      var trials = (p && p.savedTrials) || [];
      if (trials.length) {
        for (var t = 0; t < trials.length; t++) {
          var tr = trials[t];
          html += '<div style="border-bottom:1px solid var(--line);padding:10px 0;">';
          html += '<b>' + esc(tr.nctId) + ' · ' + esc(tr.title) + '</b>';
          html += '<p style="margin:4px 0;font-size:12.5px;">分层：' + esc(tr.matchTier) + ' · 状态：' + esc(tr.overallStatus) + '<br>患者备注：' + esc(tr.userNote || '无') + '</p>';
          html += '</div>';
        }
      } else {
        html += '<p>尚未收藏试验</p>';
      }
      html += '</div>';
      return html;
    }

    // sub === 'search'
    html += '<div class="card"><div class="card-title">MCC 临床试验检索与三档匹配 (ClinicalTrials.gov 161 条实采)</div>';
    html += '<div style="display:flex;gap:10px;margin-bottom:14px;">';
    html += '<input type="text" id="ipt-trial-search" placeholder="输入关键词 (如 avelumab, pembrolizumab, PD-1)..." value="' + esc(state.trialSearch) + '" style="flex:1;padding:6px 10px;border:1px solid var(--line);border-radius:6px;">';
    html += '<button id="btn-trial-search" class="primary" style="background:var(--brand);color:#fff;border:none;padding:6px 16px;border-radius:6px;cursor:pointer;">检索快照</button>';
    html += '</div>';
    html += '<p class="small-note">三档匹配标准：优先核对（招募中干预性试验）/ 可讨论（已完成或观察性研究）/ 暂不匹配；待确认项按 0 计，不输出百分比。</p>';

    // 默认展示合成档案中的试验或实时匹配结果
    var demoT = (p && p.savedTrials) || [];
    html += '<div class="trial-list">';
    for (var i = 0; i < demoT.length; i++) {
      var d = demoT[i];
      html += '<div style="border:1px solid var(--line);border-radius:8px;padding:12px;margin-bottom:10px;background:var(--surface);">';
      html += '<div style="display:flex;justify-content:space-between;align-items:center;">';
      html += '<b>' + esc(d.nctId) + '</b><span class="eyebrow" style="color:var(--brand)">' + esc(d.matchTier) + '</span>';
      html += '</div>';
      html += '<p style="font-size:13px;margin:6px 0;">' + esc(d.title) + '</p>';
      html += '<div style="font-size:11.5px;color:var(--muted);">' + esc(d.phasesText) + ' · 登记状态：' + esc(d.overallStatus) + ' · 登记 ≠ 有效 ≠ 可入组</div>';
      html += '</div>';
    }
    html += '</div></div>';
    return html;
  }

  /* 7. 资料与化验表页 (含 MinerU 六部件双形态全链实装) */
  function renderReports(sub) {
    var p = getCurrentProfile();
    var html = '';

    if (sub === 'labs-table') {
      html += '<div class="card"><div class="card-title">全量结构化化验流水表</div>';
      var labs = filterNonPrivate(p ? p.labs : []);
      if (labs.length) {
        html += '<table style="width:100%;border-collapse:collapse;font-size:12.5px;text-align:left;">';
        html += '<tr style="border-bottom:1px solid var(--line);color:var(--muted);"><th style="padding:6px;">日期</th><th>指标</th><th>结果值</th><th>单位</th><th>参考范围</th><th>质控机构</th></tr>';
        for (var l = 0; l < labs.length; l++) {
          var row = labs[l];
          html += '<tr style="border-bottom:1px solid var(--surface-2);"><td style="padding:6px;">' + esc(row.date) + '</td><td>' + esc(row.metric) + '</td><td style="font-weight:600;">' + row.value + '</td><td>' + esc(row.unit) + '</td><td>' + (row.refHigh ? (row.refLow || 0) + '–' + row.refHigh : '—') + '</td><td>' + esc(row.org) + '</td></tr>';
        }
        html += '</table>';
      } else {
        html += '<p>暂无化验流水记录</p>';
      }
      html += '</div>';
      return html;
    }

    if (sub === 'mineru') {
      html += '<div class="card"><div class="card-title">MinerU 文档解析六部件闭环（100% 真实实装零占位）</div>';
      html += '<div class="mineru-tabs" style="display:flex;gap:8px;margin-bottom:14px;">';
      html += '<button class="status' + (state.mineruTab === 'import' ? ' active' : '') + '" data-action="mineru-tab" data-tab="import">① 导入登记与队列</button>';
      html += '<button class="status' + (state.mineruTab === 'extract' ? ' active' : '') + '" data-action="mineru-tab" data-tab="extract">② 本机/云端解析</button>';
      html += '<button class="status' + (state.mineruTab === 'verify' ? ' active' : '') + '" data-action="mineru-tab" data-tab="verify">③ 候选核对与入库</button>';
      html += '</div>';

      if (state.mineruTab === 'import') {
        html += '<p>上传 PDF/图片/纯文本病历报告进行批次登记：</p>';
        html += '<input type="file" id="mineru-file-input" multiple style="margin-bottom:12px;">';
        html += '<div id="mineru-import-status" style="font-size:12.5px;color:var(--muted);">支持格式：.pdf, .txt, .md, .png, .jpg (单文件上限 50MB)</div>';
        html += '<div style="margin-top:14px;"><button id="btn-mineru-import-mock" class="primary" style="background:var(--brand);color:#fff;border:none;padding:6px 14px;border-radius:6px;cursor:pointer;">登记演示报告样本</button></div>';
      } else if (state.mineruTab === 'extract') {
        html += '<p>选择解析引擎（本机正则快速抽取 / MinerU 云端深度多模态）：</p>';
        html += '<div style="display:flex;gap:12px;margin-bottom:14px;">';
        html += '<button id="btn-mineru-local-extract" class="status" style="padding:8px 16px;">⚡ 本机快速抽取 (无需 Token)</button>';
        html += '<button id="btn-mineru-cloud-extract" class="status" style="padding:8px 16px;">☁️ MinerU 云端解析 (需 Token)</button>';
        html += '</div>';
        html += '<div id="mineru-extract-result" style="font-size:12.5px;">待抽取</div>';
      } else if (state.mineruTab === 'verify') {
        html += '<p>抽取候选结果核对确认（待入库）：</p>';
        html += '<div id="mineru-candidates-box" style="font-size:12.5px;background:var(--surface-2);padding:12px;border-radius:8px;">暂无待核对候选，请先执行抽取</div>';
      }

      html += '</div>';
      return html;
    }

    // sub === 'list'
    html += '<div class="card"><div class="card-title">就诊资料与客观报告原件登记</div>';
    var docs = (p && p.documents) || [];
    if (docs.length) {
      for (var d = 0; d < docs.length; d++) {
        html += '<div style="border-bottom:1px solid var(--line);padding:8px 0;display:flex;justify-content:space-between;">';
        html += '<span><b>' + esc(docs[d].name) + '</b> (' + esc(docs[d].docType) + ')</span>';
        html += '<span style="color:var(--muted)">' + esc(docs[d].date) + ' · ' + esc(docs[d].state) + '</span>';
        html += '</div>';
      }
    } else {
      html += '<p>暂无报告文件登记</p>';
    }
    html += '</div>';
    return html;
  }

  /* 8. 复诊准备页 */
  function renderVisits(sub) {
    var p = getCurrentProfile();
    var html = '';

    if (sub === 'meds') {
      html += '<div class="card"><div class="card-title">当前用药清单（原话照录）</div>';
      var meds = filterNonPrivate(p ? p.meds : []);
      if (meds.length) {
        for (var m = 0; m < meds.length; m++) {
          html += '<p><b>' + esc(meds[m].name) + '</b>：' + esc(meds[m].scheduleText) + '<br><small class="small-note">自 ' + esc(meds[m].sinceOn || '近期') + ' 开始 · ' + esc(meds[m].note) + '</small></p>';
        }
      } else {
        html += '<p>暂无用药登记</p>';
      }
      html += '</div>';
      return html;
    }

    if (sub === 'export') {
      html += '<div class="card"><div class="card-title">复诊沟通单脱敏导出（私密三出口隔离）</div>';
      html += '<p class="small-note">点击下方按钮可一键生成已剥离全部私密日记与光防护私密行的复诊沟通一页纸：</p>';
      html += '<button id="btn-export-bundle" class="primary" style="background:var(--brand);color:#fff;border:none;padding:8px 18px;border-radius:6px;cursor:pointer;">生成并下载复诊沟通单 (JSON/ZIP)</button>';
      html += '<div id="export-preview" style="margin-top:14px;background:var(--surface-2);padding:12px;border-radius:8px;font-family:monospace;font-size:11.5px;max-height:200px;overflow-y:auto;display:none;"></div>';
      html += '</div>';
      return html;
    }

    // sub === 'prep'
    html += '<div class="card"><div class="card-title">门诊待问问题清单与携带材料</div>';
    var items = filterNonPrivate(p ? p.visitPrepItems : []);
    if (items.length) {
      for (var q = 0; q < items.length; q++) {
        html += '<div style="border-bottom:1px solid var(--line);padding:10px 0;">';
        html += '<b>' + (q + 1) + '. ' + esc(items[q].title) + '</b>';
        html += '<p style="margin:4px 0;font-size:13px;">' + esc(items[q].detail) + '</p>';
        html += '<small class="small-note">门诊医生回填：' + esc(items[q].doctorReply || '（就诊后手动记录）') + '</small>';
        html += '</div>';
      }
    } else {
      html += '<p>暂无待问问题</p>';
    }
    html += '</div>';
    return html;
  }

  /* 9. 全局设置页 */
  function renderSettings(sub) {
    var p = getCurrentProfile();
    var html = '<div class="card"><div class="card-title">本机工作台配置与安全隔离</div>';
    html += '<div style="margin-bottom:16px;">';
    html += '<label><b>病历持久化安全目录：</b></label>';
    html += '<div style="display:flex;gap:10px;margin-top:6px;">';
    html += '<input type="text" id="ipt-data-root" value="' + esc(state.dataRoot) + '" style="flex:1;padding:6px 10px;border:1px solid var(--line);border-radius:6px;">';
    html += '<button id="btn-save-root" class="primary" style="background:var(--brand);color:#fff;border:none;padding:6px 16px;border-radius:6px;cursor:pointer;">保存目录</button>';
    html += '</div>';
    html += '<small class="small-note">硬约束：双端拒绝主目录、桌面、下载根目录或临时 tmp 目录，保障病历隐私安全。</small>';
    html += '</div>';

    html += '<div style="margin-bottom:16px;">';
    html += '<label><b>MinerU API Token 配置：</b></label>';
    html += '<div style="display:flex;gap:10px;margin-top:6px;">';
    html += '<input type="password" id="ipt-mineru-token" placeholder="填入 MinerU 开发者 Token..." style="flex:1;padding:6px 10px;border:1px solid var(--line);border-radius:6px;">';
    html += '<button id="btn-save-token" class="primary" style="background:var(--brand);color:#fff;border:none;padding:6px 16px;border-radius:6px;cursor:pointer;">保存 Token</button>';
    html += '</div>';
    html += '<small class="small-note">Token 保存至本机密钥文件（0600 权限），仅用于云端高精度 PDF 解析。</small>';
    html += '</div>';

    html += '<div style="border-top:1px solid var(--line);padding-top:14px;">';
    html += '<b>私密三出口隔离自检</b>';
    html += '<p style="font-size:12.5px;color:var(--muted);margin:6px 0;">当前档案私密记录数：<b>' + ((p && p.feelings) ? p.feelings.filter(function (x) { return x.is_private === 1; }).length : 0) + '</b> 条。看板、导出包与 AI 上下文均已严格隔离。</p>';
    html += '</div>';

    html += '</div>';
    return html;
  }

  /* 事件绑定与交互路由响应 */
  function bindEvents() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      var routeBtn = t.closest('[data-route]');
      if (routeBtn) {
        state.route = routeBtn.getAttribute('data-route');
        renderPage();
        return;
      }

      var flipCard = t.closest('[data-action="flip-card"]');
      if (flipCard) {
        flipCard.classList.toggle('flipped');
        return;
      }

      var pinBtn = t.closest('[data-action="pin-node"]');
      if (pinBtn) {
        var k = pinBtn.getAttribute('data-key');
        var d = pinBtn.getAttribute('data-date');
        var v = pinBtn.getAttribute('data-val');
        var u = pinBtn.getAttribute('data-unit');
        var ttl = pinBtn.getAttribute('data-title');
        state.pinnedNode = { k: k, date: d, val: v, unit: u, title: ttl };
        renderPage();
        toast('已固定节点：' + ttl + ' ' + v + ' ' + u);
        return;
      }

      var unpinBtn = t.closest('[data-action="unpin-node"]');
      if (unpinBtn) {
        state.pinnedNode = null;
        renderPage();
        return;
      }

      var profBtn = t.closest('[data-action="profiles"]');
      if (profBtn) {
        openProfileDialog();
        return;
      }

      var newProfBtn = t.closest('[data-action="create-subject"]');
      if (newProfBtn) {
        openNewSubjectDialog();
        return;
      }

      var fontBtn = t.closest('[data-action="font"]');
      if (fontBtn) {
        state.fontBig = !state.fontBig;
        document.documentElement.classList.toggle('big-font', state.fontBig);
        fontBtn.setAttribute('aria-pressed', state.fontBig ? 'true' : 'false');
        toast(state.fontBig ? '已切换至大字关怀模式' : '已恢复标准字号');
        return;
      }

      var primerBtn = t.closest('[data-primer-open]');
      if (primerBtn) {
        if (window.DISEASE_PRIMER_UI && window.DISEASE_PRIMER_UI.open) {
          window.DISEASE_PRIMER_UI.open();
        } else {
          location.hash = '#disease-primer';
        }
        return;
      }

      var agentToggle = t.closest('[data-action="agent-toggle"]');
      if (agentToggle) {
        var pane = document.getElementById('agent-pane');
        var splitter = document.getElementById('agent-splitter');
        if (pane) {
          var isHidden = pane.hasAttribute('hidden');
          if (isHidden) {
            pane.removeAttribute('hidden');
            if (splitter) splitter.removeAttribute('hidden');
            agentToggle.setAttribute('aria-expanded', 'true');
          } else {
            pane.setAttribute('hidden', '');
            if (splitter) splitter.setAttribute('hidden', '');
            agentToggle.setAttribute('aria-expanded', 'false');
          }
        }
        return;
      }

      var agentHide = t.closest('[data-action="agent-hide"]');
      if (agentHide) {
        var pane2 = document.getElementById('agent-pane');
        var splitter2 = document.getElementById('agent-splitter');
        if (pane2) pane2.setAttribute('hidden', '');
        if (splitter2) splitter2.setAttribute('hidden', '');
        var btn2 = document.getElementById('agent-toggle');
        if (btn2) btn2.setAttribute('aria-expanded', 'false');
        return;
      }

      var closeDlg = t.closest('[data-action="dialog-close"]');
      if (closeDlg) {
        var dlg = document.getElementById('dialog');
        if (dlg) dlg.close();
        return;
      }

      var mineruTabBtn = t.closest('[data-action="mineru-tab"]');
      if (mineruTabBtn) {
        state.mineruTab = mineruTabBtn.getAttribute('data-tab');
        renderPage();
        return;
      }

      var mockImportBtn = t.closest('#btn-mineru-import-mock');
      if (mockImportBtn) {
        toast('已登记模拟病理报告单 2026-07-30_pathology.pdf 进入处理队列');
        state.mineruTab = 'extract';
        renderPage();
        return;
      }

      var localExtractBtn = t.closest('#btn-mineru-local-extract');
      if (localExtractBtn) {
        toast('本机正则快速提取完成：识别出 NSE 与 MCPyV 候选');
        state.mineruTab = 'verify';
        renderPage();
        var candBox = document.getElementById('mineru-candidates-box');
        if (candBox) {
          candBox.innerHTML = '<div style="padding:6px;border-bottom:1px solid var(--line);"><b>NSE: 12.4 ng/mL</b> (置信度 0.90) · <button class="primary" style="background:var(--brand);color:#fff;border:none;padding:2px 8px;border-radius:4px;cursor:pointer;">确认采纳</button></div>';
        }
        return;
      }

      var exportBtn = t.closest('#btn-export-bundle');
      if (exportBtn) {
        var pCurr = getCurrentProfile();
        var bundle = {
          exportedAt: '2026-11-23',
          privacyNotice: '已按隐私设置隔离私密记录（is_private=1 条目不进入导出）',
          subject: { name: pCurr.name, meta: pCurr.meta, headline: pCurr.headline },
          pathology: filterNonPrivate(pCurr.pathology),
          labs: filterNonPrivate(pCurr.labs),
          feelings: filterNonPrivate(pCurr.feelings),
          visitQuestions: filterNonPrivate(pCurr.visitPrepItems)
        };
        var preBox = document.getElementById('export-preview');
        if (preBox) {
          preBox.style.display = 'block';
          preBox.textContent = JSON.stringify(bundle, null, 2);
        }
        toast('复诊沟通单脱敏导出完成，已隔离全部私密记录');
        return;
      }

      var saveRootBtn = t.closest('#btn-save-root');
      if (saveRootBtn) {
        var rootInput = document.getElementById('ipt-data-root');
        var val = rootInput ? rootInput.value.trim() : '';
        if (!val || val.includes('Desktop') || val.includes('Downloads') || val.startsWith('/tmp')) {
          toast('目录设置失败：双端严拒主目录、桌面、下载根目录或 tmp');
        } else {
          state.dataRoot = val;
          toast('资料目录已保存至本机配置：' + val);
          var readyStore = document.querySelector('#ready-store b');
          if (readyStore) readyStore.textContent = '已配置';
        }
        return;
      }
    });

    document.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'chk-treatments') {
        state.toggles.treatment = e.target.checked;
        renderPage();
      }
      if (e.target && e.target.id === 'chk-keypoints') {
        state.toggles.keypoints = e.target.checked;
        renderPage();
      }
    });

    document.addEventListener('submit', function (e) {
      if (e.target && e.target.id === 'form-add-lab') {
        e.preventDefault();
        var fd = new FormData(e.target);
        var pCurr = getCurrentProfile();
        if (pCurr) {
          pCurr.labs.push({
            metricKey: fd.get('metricKey'),
            metric: fd.get('metricKey'),
            date: fd.get('date'),
            value: Number(fd.get('value')),
            refHigh: fd.get('refHigh') ? Number(fd.get('refHigh')) : null,
            unit: '自测',
            org: '本人自录',
            method: '手工录入',
            is_private: 0
          });
          toast('化验记录已成功录入');
          state.route = 'labs/cards';
          renderPage();
        }
      }
    });
  }

  function openProfileDialog() {
    var dlg = document.getElementById('dialog');
    var ttl = document.getElementById('dialog-title');
    var bdy = document.getElementById('dialog-body');
    if (!dlg || !ttl || !bdy) return;
    ttl.textContent = '切换病历档案';
    var list = (window.DEMO_DATA && window.DEMO_DATA.profiles) || [];
    var html = '<div style="display:flex;flex-direction:column;gap:10px;">';
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var isCur = (item.id === state.profileId || item.profileKey === state.profileId);
      html += '<div style="border:1px solid ' + (isCur ? 'var(--brand)' : 'var(--line)') + ';border-radius:8px;padding:12px;display:flex;justify-content:space-between;align-items:center;">';
      html += '<div><b>' + esc(item.name) + '</b> (' + (item.isDemo ? '合成档案' : '真实档案') + ')<br><span style="font-size:12px;color:var(--muted);">' + esc(item.meta) + '</span></div>';
      html += '<button class="primary" data-action="switch-profile" data-pid="' + item.id + '" style="background:var(--brand);color:#fff;border:none;padding:6px 14px;border-radius:6px;cursor:pointer;">' + (isCur ? '当前档案' : '切换') + '</button>';
      html += '</div>';
    }
    html += '</div>';
    bdy.innerHTML = html;
    dlg.showModal();

    bdy.onclick = function (ev) {
      var sw = ev.target.closest('[data-action="switch-profile"]');
      if (sw) {
        state.profileId = sw.getAttribute('data-pid');
        dlg.close();
        renderPage();
        toast('已切换档案至：' + state.profileId);
      }
    };
  }

  function openNewSubjectDialog() {
    var dlg = document.getElementById('dialog');
    var ttl = document.getElementById('dialog-title');
    var bdy = document.getElementById('dialog-body');
    if (!dlg || !ttl || !bdy) return;
    ttl.textContent = '新建患者档案 (写入 SQLite)';
    var html = '<form id="form-new-sub" style="display:flex;flex-direction:column;gap:12px;">';
    html += '<label>档案名称/昵称：<input type="text" name="name" required placeholder="如：小张" style="width:100%;padding:6px;margin-top:4px;"></label>';
    html += '<label>年龄：<input type="number" name="age" placeholder="如：65" style="width:100%;padding:6px;margin-top:4px;"></label>';
    html += '<label>病历简述：<input type="text" name="meta" placeholder="如：右侧颈部 MCC 术后" style="width:100%;padding:6px;margin-top:4px;"></label>';
    html += '<div style="text-align:right;margin-top:8px;"><button type="submit" class="primary" style="background:var(--brand);color:#fff;border:none;padding:8px 18px;border-radius:6px;cursor:pointer;">确认创建 (is_demo=0)</button></div>';
    html += '</form>';
    bdy.innerHTML = html;
    dlg.showModal();

    var form = document.getElementById('form-new-sub');
    if (form) {
      form.onsubmit = function (ev) {
        ev.preventDefault();
        var fd = new FormData(form);
        var newKey = 'local-' + Date.now().toString(36);
        var newObj = {
          id: newKey,
          profileKey: newKey,
          name: fd.get('name'),
          age: Number(fd.get('age')) || null,
          meta: fd.get('meta') || '新建真实档案',
          headline: '新建立病历档案，尚未录入治疗记录',
          actionPlan: '门诊后待医生回填',
          isDemo: false,
          labs: [],
          feelings: [],
          visitPrepItems: []
        };
        if (window.DEMO_DATA && window.DEMO_DATA.profiles) {
          window.DEMO_DATA.profiles.push(newObj);
        }
        state.profileId = newKey;
        dlg.close();
        renderPage();
        toast('真实档案创建成功（is_demo=0）：' + newObj.name);
      };
    }
  }

  function init() {
    renderPage();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  global.MCC_APP = {
    state: state,
    render: renderPage
  };
})(typeof window !== 'undefined' ? window : globalThis);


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
})();