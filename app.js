/*
 * 外傷 ICD-10-CM ＆ 台灣健保處置碼快查 — 互動邏輯
 */
(function () {
  'use strict';

  var DATA = window.TRAUMA_DATA;
  var SVG = window.TRAUMA_SVG;

  var state = {
    orientation: 'front', // 'front' | 'back'
    zoomView: 'full',     // 'full' | 'head' | 'hand_r' | 'hand_l' | 'foot_r' | 'foot_l'
    selectedPartId: 'forearm_r',
    woundType: 'laceration',
    encounter: 'A',
    depth: 'superficial',
    lengthCm: 3,
    burnBsa: 'lt11',
    statuses: new Set(),
    searchQuery: '',
    basket: []
  };

  var bsaLabels = {
    lt11: '<11 BSA',
    '11_35': '11–35 BSA',
    '36_50': '36–50 BSA'
  };

  var $ = function (id) { return document.getElementById(id); };

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('已複製 ' + (label || text));
      }).catch(function () {
        fallbackCopy(text, label);
      });
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('已複製 ' + (label || text));
    } catch (e) {
      showToast('複製失敗，請手動選取');
    }
    document.body.removeChild(ta);
  }

  function bindSvgEvents() {
    var container = $('svgContainer');
    container.querySelectorAll('[data-part]').forEach(function (el) {
      var activate = function () {
        state.selectedPartId = el.getAttribute('data-part');
        var part = DATA.bodyParts[state.selectedPartId];
        if (part && !part.hasNail) {
          state.statuses.delete('nail_damage');
        }
        renderAll();
      };
      el.addEventListener('click', activate);
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });

    container.querySelectorAll('[data-zoom]').forEach(function (el) {
      var zoomTo = function (e) {
        e.stopPropagation();
        state.zoomView = el.getAttribute('data-zoom');
        renderAll();
      };
      el.addEventListener('click', zoomTo);
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          zoomTo(e);
        }
      });
    });
  }

  function renderAtlas() {
    var activeMode = state.zoomView === 'full' ? state.orientation : state.zoomView;
    $('svgContainer').innerHTML = SVG.renderBodySvg(activeMode, state.selectedPartId);
    bindSvgEvents();

    document.querySelectorAll('[data-orientation]').forEach(function (btn) {
      btn.classList.toggle('active', state.zoomView === 'full' && btn.getAttribute('data-orientation') === state.orientation);
    });
    document.querySelectorAll('#zoomBar [data-zoom]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-zoom') === state.zoomView);
    });

    // 快搜部位清單
    var q = state.searchQuery.trim().toLowerCase();
    var allParts = Object.keys(DATA.bodyParts).map(function (k) { return DATA.bodyParts[k]; });
    var filtered = q
      ? allParts.filter(function (p) {
          if (p.name.toLowerCase().indexOf(q) !== -1) return true;
          if (p.enName.toLowerCase().indexOf(q) !== -1) return true;
          return p.keywords.some(function (kw) { return kw.toLowerCase().indexOf(q) !== -1; });
        })
      : allParts.filter(function (p) {
          if (state.zoomView === 'head') return p.group === '頭臉頸部';
          if (state.zoomView === 'hand_r') return p.zoomView === 'hand_r';
          if (state.zoomView === 'hand_l') return p.zoomView === 'hand_l';
          if (state.zoomView === 'foot_r') return p.zoomView === 'foot_r';
          if (state.zoomView === 'foot_l') return p.zoomView === 'foot_l';
          return p.id === state.selectedPartId || ['face_other', 'scalp', 'forearm_r', 'forearm_l', 'hand_r', 'lower_leg_r', 'foot_r', 'knee_r'].indexOf(p.id) !== -1;
        });

    var listHtml = filtered.map(function (p) {
      var active = p.id === state.selectedPartId ? ' active' : '';
      return '<button type="button" class="chip-btn' + active + '" data-quick-part="' + p.id + '">' + escapeHtml(p.name) + '</button>';
    }).join('');
    $('quickPartList').innerHTML = listHtml || '<span class="field-hint">找不到符合的部位</span>';

    $('quickPartList').querySelectorAll('[data-quick-part]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pid = btn.getAttribute('data-quick-part');
        state.selectedPartId = pid;
        var part = DATA.bodyParts[pid];
        if (part && part.zoomView) {
          state.zoomView = part.zoomView;
        }
        if (part && !part.hasNail) {
          state.statuses.delete('nail_damage');
        }
        renderAll();
      });
    });
  }

  function renderControls() {
    var part = DATA.bodyParts[state.selectedPartId];
    var wMeta = DATA.woundTypeMap[state.woundType];

    // 就醫階段
    $('encounterGroup').innerHTML = DATA.encounterOptions.map(function (opt) {
      var active = opt.id === state.encounter ? ' active' : '';
      return '<button type="button" class="seg-btn' + active + '" style="flex:1;" data-encounter="' + opt.id + '">' + escapeHtml(opt.label) + '</button>';
    }).join('');
    $('encounterGroup').querySelectorAll('[data-encounter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.encounter = btn.getAttribute('data-encounter');
        renderAll();
      });
    });

    // 傷口型態
    $('woundTypeGrid').innerHTML = DATA.woundTypes.map(function (w) {
      var active = w.id === state.woundType ? ' active' : '';
      return '<button type="button" class="wound-btn' + active + '" data-wound="' + w.id + '">' +
        '<span>' + w.icon + ' ' + escapeHtml(w.name) + '</span>' +
        '<span class="en">' + escapeHtml(w.en) + '</span>' +
        '</button>';
    }).join('');
    $('woundTypeGrid').querySelectorAll('[data-wound]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.woundType = btn.getAttribute('data-wound');
        if (!DATA.woundTypeMap[state.woundType].supportsFB) {
          state.statuses.delete('foreign_body');
        }
        renderAll();
      });
    });

    // 深度 / 長度 / BSA 顯示控制
    var showDepth = wMeta.supportsDepth && state.encounter === 'A';
    $('depthBlock').style.display = showDepth ? 'block' : 'none';
    document.querySelectorAll('[data-depth]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-depth') === state.depth);
    });

    var isBurn = wMeta.isBurn;
    var showLength = !isBurn && state.encounter !== 'S' && !(state.encounter === 'A' && state.woundType === 'contusion');
    $('lengthBlock').style.display = showLength ? 'block' : 'none';
    $('burnBlock').style.display = isBurn && state.encounter === 'A' ? 'block' : 'none';

    $('lengthInput').value = state.lengthCm;
    document.querySelectorAll('#lengthBlock [data-len]').forEach(function (btn) {
      var val = parseFloat(btn.getAttribute('data-len'));
      var active = (val === 3 && state.lengthCm < 5) ||
        (val === 7 && state.lengthCm >= 5 && state.lengthCm <= 10) ||
        (val === 12 && state.lengthCm > 10);
      btn.classList.toggle('active', active);
    });
    document.querySelectorAll('#burnBlock [data-bsa]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-bsa') === state.burnBsa);
    });

    // 狀態複選
    $('statusGrid').innerHTML = DATA.woundStatuses.map(function (st) {
      var disabled = (st.digitOnly && !part.hasNail) || (st.id === 'foreign_body' && !wMeta.supportsFB);
      var checked = !disabled && state.statuses.has(st.id);
      return '<label class="status-item' + (checked ? ' active' : '') + (disabled ? ' disabled' : '') + '">' +
        '<input type="checkbox" data-status="' + st.id + '" ' + (checked ? 'checked' : '') + ' ' + (disabled ? 'disabled' : '') + '>' +
        '<span class="status-text">' +
          '<span class="status-title">' + escapeHtml(st.label) + '</span>' +
          '<span class="status-sub">' + escapeHtml(st.hint) + '</span>' +
        '</span>' +
      '</label>';
    }).join('');
    $('statusGrid').querySelectorAll('[data-status]').forEach(function (chk) {
      chk.addEventListener('change', function () {
        var id = chk.getAttribute('data-status');
        if (chk.checked) state.statuses.add(id);
        else state.statuses.delete(id);
        renderAll();
      });
    });
  }

  function renderResults() {
    var part = DATA.bodyParts[state.selectedPartId];
    var wMeta = DATA.woundTypeMap[state.woundType];
    var encObj = DATA.encounterOptions.filter(function (o) { return o.id === state.encounter; })[0];
    var region = DATA.nhiRegions[part.nhiRegion];

    var primaryIcd = DATA.resolvePrimaryIcd(part, state.woundType, state.encounter, state.statuses);
    var associated = DATA.resolveAssociatedCodes(part, state.woundType, state.encounter, state.statuses);
    var nhi = DATA.computeNhiSuggestions({
      part: part,
      woundType: state.woundType,
      encounter: state.encounter,
      depth: state.depth,
      lengthCm: state.lengthCm,
      burnBsa: state.burnBsa,
      statuses: state.statuses
    });

    // Summary banner
    $('summaryTitle').textContent = wMeta.name + ' · ' + part.name;
    var metaTags = [
      '<span class="region-tag">七區：' + escapeHtml(region.name) + '</span>',
      part.isFace ? '<span class="region-tag" style="color:var(--danger);border-color:var(--danger-line);background:var(--danger-bg);">臉部外傷</span>' : '',
      '<span>' + escapeHtml(encObj.short) + '</span>',
      wMeta.isBurn ? ('<span>' + escapeHtml(bsaLabels[state.burnBsa]) + '</span>') : ('<span>' + state.lengthCm + ' cm</span>'),
      (wMeta.supportsDepth && state.encounter === 'A') ? ('<span>' + (state.depth === 'deep' ? '深部複雜' : '表淺') + '</span>') : ''
    ].filter(Boolean).join(' · ');
    $('summaryMeta').innerHTML = metaTags;

    // A. Primary ICD-10
    var active7 = primaryIcd.seventh;
    $('primaryIcdArea').innerHTML =
      '<div class="primary-icd-card">' +
        '<div>' +
          '<div class="big-code mono">' + escapeHtml(primaryIcd.code) + '</div>' +
          '<div class="code-zh">' + escapeHtml(primaryIcd.zh) + '</div>' +
          '<div class="code-en">' + escapeHtml(primaryIcd.en) + '</div>' +
        '</div>' +
        '<button type="button" class="btn-copy" data-copy="' + escapeHtml(primaryIcd.code) + '">複製代碼</button>' +
      '</div>' +
      '<div class="phase-row">' +
        ['A', 'D', 'S'].map(function (ch) {
          var label = ch === 'A' ? '初期照護 A' : (ch === 'D' ? '後續照護 D' : '後遺症 S');
          var c = primaryIcd.variants[ch];
          return '<div class="phase-card' + (ch === active7 ? ' active' : '') + '">' +
            '<div><div class="phase-label">' + label + '</div><div class="phase-code mono">' + escapeHtml(c) + '</div></div>' +
            '<button type="button" class="btn-copy" data-copy="' + escapeHtml(c) + '">複製</button>' +
          '</div>';
        }).join('') +
      '</div>';

    // B. Associated ICD-10
    if (associated.length === 0) {
      $('assocIcdArea').innerHTML = '<div class="empty-hint">目前未勾選感染／膿瘍／異物／術後感染／破傷風等狀態。若傷口出現紅腫熱痛或化膿，請在左側勾選以自動帶出 Cellulitis（L03.xxx）或 Abscess（L02.xxx）。</div>';
    } else {
      $('assocIcdArea').innerHTML = associated.map(function (ac) {
        return '<div class="assoc-card ' + ac.tone + '">' +
          '<div>' +
            '<div><span class="assoc-code mono">' + escapeHtml(ac.code) + '</span><span class="tag-badge">' + escapeHtml(ac.tag) + '</span></div>' +
            '<div class="code-zh" style="font-size:13px;">' + escapeHtml(ac.zh) + '</div>' +
            '<div class="code-en">' + escapeHtml(ac.en) + '</div>' +
            (ac.note ? '<div class="code-en" style="margin-top:3px;color:var(--ink);">※ ' + escapeHtml(ac.note) + '</div>' : '') +
          '</div>' +
          '<button type="button" class="btn-copy" data-copy="' + escapeHtml(ac.code) + '">複製</button>' +
        '</div>';
      }).join('');
    }

    // C. NHI procedure suggestions
    var nhiHtml = '';
    if (nhi.primaryCodes.length === 0 && nhi.secondaryCodes.length === 0) {
      nhiHtml = '<div class="empty-hint">目前條件無建議之創傷處理處置碼（例如單純閉鎖性挫傷）。</div>';
    } else {
      nhiHtml += nhi.primaryCodes.map(function (p) {
        return '<div class="nhi-card">' +
          '<div>' +
            '<div><span class="nhi-code mono">' + escapeHtml(p.code) + '</span><span class="nhi-pts">' + escapeHtml(p.points) + '</span></div>' +
            '<div class="nhi-name">' + escapeHtml(p.name) + '</div>' +
            '<div class="nhi-desc">' + escapeHtml(p.desc) + '</div>' +
          '</div>' +
          '<button type="button" class="btn-copy" data-copy="' + escapeHtml(p.code) + '">複製</button>' +
        '</div>';
      }).join('');
      nhiHtml += nhi.secondaryCodes.map(function (p) {
        return '<div class="nhi-card secondary">' +
          '<div>' +
            '<div><span class="nhi-code mono" style="font-size:15.5px;">' + escapeHtml(p.code) + '</span><span class="tag-badge">併計／備選</span><span class="nhi-pts">' + escapeHtml(p.points) + '</span></div>' +
            '<div class="nhi-name" style="font-size:13px;">' + escapeHtml(p.name) + '</div>' +
            '<div class="nhi-desc">' + escapeHtml(p.desc) + '</div>' +
          '</div>' +
          '<button type="button" class="btn-copy" data-copy="' + escapeHtml(p.code) + '">複製</button>' +
        '</div>';
      }).join('');
    }
    $('nhiArea').innerHTML = nhiHtml;

    // Alerts
    $('alertArea').innerHTML = nhi.alerts.map(function (a) {
      var icon = a.level === 'danger' ? '🚨' : (a.level === 'warn' ? '⚠️' : 'ℹ️');
      return '<div class="alert-box ' + a.level + '"><span>' + icon + '</span><span>' + escapeHtml(a.text) + '</span></div>';
    }).join('');

    // Checklist
    var checklistItems = nhi.clinicalChecklist.length > 0
      ? nhi.clinicalChecklist
      : ['記錄受傷機轉、距受傷時間、過敏史與傷口部位／大小／深度／處置後衛教。'];
    $('checklistArea').innerHTML = checklistItems.map(function (t) {
      return '<li>' + escapeHtml(t) + '</li>';
    }).join('');

    // Bind copy buttons inside results
    document.querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var val = btn.getAttribute('data-copy');
        copyText(val, val);
      });
    });
  }

  function renderBasket() {
    var area = $('basketArea');
    var copyBtn = $('copySummaryBtn');
    var clearBtn = $('clearBasketBtn');

    if (state.basket.length === 0) {
      copyBtn.style.display = 'none';
      clearBtn.style.display = 'none';
      area.innerHTML = '<div class="empty-hint">若病患同時有 2 處以上傷口，請依序點選後按「＋ 加入多處傷口清單」，系統會自動依台灣健保「全身七區」規範合併計算同一區域長度與建議處置碼。</div>';
      return;
    }

    copyBtn.style.display = 'inline-block';
    clearBtn.style.display = 'inline-block';

    var agg = DATA.aggregateMultiWounds(state.basket);

    var itemsHtml = state.basket.map(function (it, idx) {
      var w = DATA.woundTypeMap[it.woundType];
      var r = DATA.nhiRegions[it.part.nhiRegion];
      var sizeText = w.isBurn ? it.burnBsaLabel : (it.lengthCm + ' cm');
      var statusBadges = [];
      if (it.statuses.indexOf('infected') !== -1) statusBadges.push('感染');
      if (it.statuses.indexOf('abscess') !== -1) statusBadges.push('膿瘍');
      if (it.statuses.indexOf('foreign_body') !== -1) statusBadges.push('異物');
      if (it.statuses.indexOf('nail_damage') !== -1) statusBadges.push('甲床');
      return '<div class="basket-item">' +
        '<div>' +
          '<strong>' + escapeHtml(it.part.name) + ' · ' + escapeHtml(w.name) + '</strong> ' +
          '<span class="region-tag">' + escapeHtml(r.shortName) + '</span> ' +
          '<span class="mono" style="color:var(--accent);font-weight:700;">' + escapeHtml(it.primaryIcd.code) + '</span> ' +
          '<span style="color:var(--muted);">(' + escapeHtml(sizeText) + (statusBadges.length ? ' · ' + statusBadges.join('/') : '') + ')</span>' +
        '</div>' +
        '<button type="button" class="btn-ghost" data-remove="' + idx + '">移除</button>' +
      '</div>';
    }).join('');

    var mergeHtml = agg.regionSummaries.map(function (rs) {
      var cls = rs.mergedWarning ? 'region-merge-card merged' : 'region-merge-card';
      var badge = rs.mergedWarning ? '<span class="merge-badge">同區併計提醒</span>' : '';
      var codes = rs.recommendedCodes.length
        ? rs.recommendedCodes.map(function (c) { return '<strong class="mono">' + escapeHtml(c.code) + '</strong>（' + escapeHtml(c.name) + '）'; }).join(' + ')
        : '不建議申報創傷處理碼';
      return '<div class="' + cls + '">' +
        '<div><strong>[' + escapeHtml(rs.region.name) + ']</strong> ' + rs.items.length + ' 處傷口' +
          (rs.totalLength > 0 ? '，合計長度 <strong>' + rs.totalLength + ' cm</strong>' : '') + badge +
        '</div>' +
        '<div style="margin-top:3px;">→ 建議申報：' + codes + '</div>' +
      '</div>';
    }).join('');

    area.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:6px;">' + itemsHtml + '</div>' +
      '<div class="section-subhead">健保七區合併試算</div>' +
      mergeHtml +
      '<div class="emr-preview mono">' + escapeHtml(agg.emrSummary) + '</div>';

    area.querySelectorAll('[data-remove]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-remove'), 10);
        state.basket.splice(idx, 1);
        renderBasket();
      });
    });

    copyBtn.onclick = function () {
      copyText(agg.emrSummary, '完整病歷＋申報摘要');
    };
  }

  function renderAll() {
    renderAtlas();
    renderControls();
    renderResults();
    renderBasket();
  }

  function init() {
    // Theme restore
    var savedTheme = null;
    try { savedTheme = localStorage.getItem('trauma_theme'); } catch (e) {}
    if (savedTheme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      $('themeToggle').textContent = '淺色模式';
    }
    $('themeToggle').addEventListener('click', function () {
      var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        $('themeToggle').textContent = '深色模式';
        try { localStorage.setItem('trauma_theme', 'light'); } catch (e) {}
      } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        $('themeToggle').textContent = '淺色模式';
        try { localStorage.setItem('trauma_theme', 'dark'); } catch (e) {}
      }
    });

    // 正／背面切換
    document.querySelectorAll('[data-orientation]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.orientation = btn.getAttribute('data-orientation');
        state.zoomView = 'full';
        renderAll();
      });
    });

    // 局部放大按鈕
    document.querySelectorAll('#zoomBar [data-zoom]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.zoomView = btn.getAttribute('data-zoom');
        renderAll();
      });
    });

    // 部位搜尋
    $('partSearch').addEventListener('input', function (e) {
      state.searchQuery = e.target.value;
      renderAtlas();
    });

    // 深度切換
    document.querySelectorAll('[data-depth]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.depth = btn.getAttribute('data-depth');
        renderAll();
      });
    });

    // 長度快速鈕與輸入框
    document.querySelectorAll('#lengthBlock [data-len]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lengthCm = parseFloat(btn.getAttribute('data-len'));
        renderAll();
      });
    });
    $('lengthInput').addEventListener('input', function (e) {
      var val = parseFloat(e.target.value);
      if (!isNaN(val) && val > 0) {
        state.lengthCm = val;
        renderResults();
      }
    });

    // 燒燙傷 BSA
    document.querySelectorAll('#burnBlock [data-bsa]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.burnBsa = btn.getAttribute('data-bsa');
        renderAll();
      });
    });

    // 加入多處傷口清單
    $('addToBasketBtn').addEventListener('click', function () {
      var part = DATA.bodyParts[state.selectedPartId];
      var statusArr = Array.from(state.statuses);
      var primaryIcd = DATA.resolvePrimaryIcd(part, state.woundType, state.encounter, state.statuses);
      var associatedCodes = DATA.resolveAssociatedCodes(part, state.woundType, state.encounter, state.statuses);
      var nhi = DATA.computeNhiSuggestions({
        part: part,
        woundType: state.woundType,
        encounter: state.encounter,
        depth: state.depth,
        lengthCm: state.lengthCm,
        burnBsa: state.burnBsa,
        statuses: state.statuses
      });
      state.basket.push({
        part: part,
        woundType: state.woundType,
        encounter: state.encounter,
        depth: state.depth,
        lengthCm: state.lengthCm,
        burnBsa: state.burnBsa,
        burnBsaLabel: bsaLabels[state.burnBsa],
        statuses: statusArr,
        primaryIcd: primaryIcd,
        associatedCodes: associatedCodes,
        nhi: nhi
      });
      showToast('已加入「' + part.name + ' · ' + DATA.woundTypeMap[state.woundType].name + '」');
      renderBasket();
    });

    $('clearBasketBtn').addEventListener('click', function () {
      state.basket = [];
      renderBasket();
      showToast('已清空多處傷口清單');
    });

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
