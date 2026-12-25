/*
 * 外傷 ICD-10-CM ＆ 台灣健保處置碼快查 v2 — 互動邏輯
 */
(function () {
  'use strict';

  var DATA = window.TRAUMA_DATA;
  var SVG = window.TRAUMA_SVG;

  var FAV_KEY = 'trauma_favorites_v2';
  var THEME_KEY = 'trauma_theme';
  var BACK_ONLY_PARTS = ['chest_back_r', 'chest_back_l', 'lower_back', 'buttock_r', 'buttock_l'];
  var FRONT_ONLY_PARTS = ['chest_front_r', 'chest_front_l', 'abdomen'];

  var state = {
    orientation: 'front',
    zoomView: 'full',
    selectedPartId: 'forearm_r',
    woundType: 'laceration',
    encounter: 'A',
    depth: 'superficial',
    lengthCm: 3,
    burnBsa: 'lt11',
    fractureOpen: false,
    orthoAction: 'splint', // 'splint' | 'cast' | 'reduction' | 'observe'
    fbEyeSub: 'cornea',    // 'cornea' | 'conj' | 'skin'
    statuses: new Set(),
    searchQuery: '',
    showAllMeds: false,
    includeMedsInSummary: true,
    multiClickMode: false,
    favorites: [],
    basket: []
  };

  function syncViewForPart(partId) {
    var p = DATA.bodyParts[partId];
    if (!p) return;
    if (p.zoomView) {
      state.zoomView = p.zoomView;
    } else if (BACK_ONLY_PARTS.indexOf(partId) !== -1) {
      state.orientation = 'back';
      state.zoomView = 'full';
    } else if (FRONT_ONLY_PARTS.indexOf(partId) !== -1) {
      state.orientation = 'front';
      state.zoomView = 'full';
    }
  }

  function formatCombinedProc(cp) {
    return cp.count > 1 ? (cp.code + ' × ' + cp.count) : cp.code;
  }

  function buildFullSummaryText(agg) {
    var summaryText = agg.emrSummary;
    if (state.includeMedsInSummary) {
      var seenMed = {};
      var medLines = [];
      state.basket.forEach(function (it) {
        var mRecs = DATA.recommendMedications({
          part: it.part,
          woundType: it.woundType,
          fractureOpen: it.fractureOpen,
          statuses: it.statuses
        });
        mRecs.forEach(function (r) {
          if (r.priority === 'first' && !seenMed[r.med.id]) {
            seenMed[r.med.id] = true;
            medLines.push('  - ' + r.med.name + '（參考碼 ' + r.med.primaryCode + '）');
          }
        });
      });
      if (medLines.length > 0) {
        summaryText += '\n建議首選用藥參考：\n' + medLines.join('\n');
      }
    }
    return summaryText;
  }

  function addCurrentToBasket() {
    var part = DATA.bodyParts[state.selectedPartId];
    var statusArr = Array.from(state.statuses);
    var primaryIcd = DATA.resolvePrimaryIcd(part, state.woundType, state.encounter, state.statuses, {
      fractureOpen: state.fractureOpen,
      fbEyeSub: state.fbEyeSub
    });
    if (primaryIcd.notApplicable) {
      showToast('此部位與傷病型態無適用診斷碼，未加入清單');
      return;
    }
    var associatedCodes = DATA.resolveAssociatedCodes(part, state.woundType, state.encounter, state.statuses);
    var nhi = DATA.computeNhiSuggestions({
      part: part,
      woundType: state.woundType,
      encounter: state.encounter,
      depth: state.depth,
      lengthCm: state.lengthCm,
      burnBsa: state.burnBsa,
      fractureOpen: state.fractureOpen,
      orthoAction: state.orthoAction,
      fbEyeSub: state.fbEyeSub,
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
      fractureOpen: state.fractureOpen,
      orthoAction: state.orthoAction,
      fbEyeSub: state.fbEyeSub,
      statuses: statusArr,
      primaryIcd: primaryIcd,
      associatedCodes: associatedCodes,
      nhi: nhi
    });
    showToast('已加入「' + part.name + ' · ' + DATA.woundTypeMap[state.woundType].name + '」（共 ' + state.basket.length + ' 處）');
    renderBasket();
    renderAtlas();
  }

  function resetAll() {
    state.orientation = 'front';
    state.zoomView = 'full';
    state.selectedPartId = 'forearm_r';
    state.woundType = 'laceration';
    state.encounter = 'A';
    state.depth = 'superficial';
    state.lengthCm = 3;
    state.burnBsa = 'lt11';
    state.fractureOpen = false;
    state.orthoAction = 'splint';
    state.fbEyeSub = 'cornea';
    state.statuses = new Set();
    state.searchQuery = '';
    state.showAllMeds = false;
    state.multiClickMode = false;
    state.basket = [];
    $('partSearch').value = '';
    $('multiClickToggle').checked = false;
    renderAll();
    showToast('已一鍵清空全部選項與清單');
  }

  function syncLengthChips() {
    document.querySelectorAll('#lengthBlock [data-len]').forEach(function (btn) {
      var val = parseFloat(btn.getAttribute('data-len'));
      var active = (val === 3 && state.lengthCm < 5) ||
        (val === 7 && state.lengthCm >= 5 && state.lengthCm <= 10) ||
        (val === 12 && state.lengthCm > 10);
      btn.classList.toggle('active', active);
    });
  }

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

  function loadFavorites() {
    try {
      var raw = localStorage.getItem(FAV_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) state.favorites = parsed;
      }
    } catch (e) {}
  }

  function saveFavorites() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(state.favorites)); } catch (e) {}
  }

  function applyConfig(cfg) {
    if (cfg.partId && DATA.bodyParts[cfg.partId]) {
      state.selectedPartId = cfg.partId;
      state.zoomView = 'full';
      syncViewForPart(cfg.partId);
    }
    if (cfg.woundType) state.woundType = cfg.woundType;
    if (cfg.encounter) state.encounter = cfg.encounter;
    if (cfg.depth) state.depth = cfg.depth;
    if (typeof cfg.lengthCm === 'number') state.lengthCm = cfg.lengthCm;
    if (cfg.burnBsa) state.burnBsa = cfg.burnBsa;
    if (typeof cfg.fractureOpen === 'boolean') state.fractureOpen = cfg.fractureOpen;
    if (cfg.orthoAction) state.orthoAction = cfg.orthoAction;
    if (cfg.fbEyeSub) state.fbEyeSub = cfg.fbEyeSub;
    state.statuses = new Set(Array.isArray(cfg.statuses) ? cfg.statuses : []);
    if (!DATA.bodyParts[state.selectedPartId].hasNail) state.statuses.delete('nail_damage');
    if (!DATA.woundTypeMap[state.woundType].supportsFB) state.statuses.delete('foreign_body');
    renderAll();
  }

  function renderPresetsAndFavorites() {
    $('presetBar').innerHTML = DATA.clinicalPresets.map(function (pr) {
      return '<button type="button" class="preset-btn" data-preset="' + pr.id + '">' + pr.icon + ' ' + escapeHtml(pr.label) + '</button>';
    }).join('');
    $('presetBar').querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pid = btn.getAttribute('data-preset');
        var found = DATA.clinicalPresets.filter(function (x) { return x.id === pid; })[0];
        if (found) {
          applyConfig(found.apply);
          showToast('已套用「' + found.label + '」');
        }
      });
    });

    if (state.favorites.length === 0) {
      $('savedRow').style.display = 'none';
      return;
    }
    $('savedRow').style.display = 'flex';
    $('favoritesBar').innerHTML = state.favorites.map(function (fav, idx) {
      return '<span class="fav-chip" data-fav-idx="' + idx + '">' +
        '<span>' + escapeHtml(fav.label) + '</span>' +
        '<button type="button" class="fav-del" data-fav-del="' + idx + '" title="刪除此收藏">×</button>' +
      '</span>';
    }).join('');

    $('favoritesBar').querySelectorAll('[data-fav-idx]').forEach(function (chip) {
      chip.addEventListener('click', function (e) {
        if (e.target.hasAttribute('data-fav-del')) return;
        var idx = parseInt(chip.getAttribute('data-fav-idx'), 10);
        if (state.favorites[idx]) {
          applyConfig(state.favorites[idx].config);
          showToast('已切換至收藏「' + state.favorites[idx].label + '」');
        }
      });
    });
    $('favoritesBar').querySelectorAll('[data-fav-del]').forEach(function (del) {
      del.addEventListener('click', function (e) {
        e.stopPropagation();
        var idx = parseInt(del.getAttribute('data-fav-del'), 10);
        state.favorites.splice(idx, 1);
        saveFavorites();
        renderPresetsAndFavorites();
      });
    });
  }

  function bindSvgEvents() {
    var container = $('svgContainer');
    container.querySelectorAll('[data-part]').forEach(function (el) {
      var activate = function () {
        state.selectedPartId = el.getAttribute('data-part');
        var part = DATA.bodyParts[state.selectedPartId];
        if (part && !part.hasNail) state.statuses.delete('nail_damage');
        if (state.multiClickMode) {
          addCurrentToBasket();
          renderControls();
          renderResults();
        } else {
          renderAll();
        }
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
    var basketPartIds = state.basket.map(function (it) { return it.part.id; });
    $('svgContainer').innerHTML = SVG.renderBodySvg(activeMode, state.selectedPartId, basketPartIds);
    bindSvgEvents();

    document.querySelectorAll('[data-orientation]').forEach(function (btn) {
      btn.classList.toggle('active', state.zoomView === 'full' && btn.getAttribute('data-orientation') === state.orientation);
    });
    document.querySelectorAll('#zoomBar [data-zoom]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-zoom') === state.zoomView);
    });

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
          return p.id === state.selectedPartId || ['face_other', 'scalp', 'forearm_r', 'wrist_r', 'hand_r', 'ankle_r', 'lower_leg_r', 'foot_r'].indexOf(p.id) !== -1;
        });

    $('quickPartList').innerHTML = filtered.map(function (p) {
      var active = p.id === state.selectedPartId ? ' active' : '';
      return '<button type="button" class="chip-btn' + active + '" data-quick-part="' + p.id + '">' + escapeHtml(p.name) + '</button>';
    }).join('') || '<span class="field-hint">找不到符合的部位</span>';

    $('quickPartList').querySelectorAll('[data-quick-part]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pid = btn.getAttribute('data-quick-part');
        state.selectedPartId = pid;
        syncViewForPart(pid);
        var part = DATA.bodyParts[pid];
        if (part && !part.hasNail) state.statuses.delete('nail_damage');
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

    // 分類傷病型態
    $('woundTypeGrid').innerHTML = DATA.woundCategories.map(function (cat) {
      var items = DATA.woundTypes.filter(function (w) { return w.category === cat.id; });
      return '<div class="wound-cat-title">' + escapeHtml(cat.label) + '</div>' +
        '<div class="wound-grid">' +
        items.map(function (w) {
          var active = w.id === state.woundType ? ' active' : '';
          return '<button type="button" class="wound-btn' + active + '" data-wound="' + w.id + '">' +
            '<span>' + w.icon + ' ' + escapeHtml(w.name) + '</span>' +
            '<span class="en">' + escapeHtml(w.en) + '</span>' +
          '</button>';
        }).join('') +
        '</div>';
    }).join('');
    $('woundTypeGrid').querySelectorAll('[data-wound]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-wound');
        state.woundType = next;
        if (!DATA.woundTypeMap[next].supportsFB) state.statuses.delete('foreign_body');
        if (next === 'fracture' && state.orthoAction === 'observe') state.orthoAction = 'splint';
        if (next === 'sprain') state.orthoAction = 'observe';
        renderAll();
      });
    });

    // 眼部異物細分
    var showEyeFb = state.woundType === 'foreign_body_removal' && part.fbMode === 'eye';
    $('eyeFbBlock').style.display = showEyeFb ? 'block' : 'none';
    document.querySelectorAll('[data-eye-fb]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-eye-fb') === state.fbEyeSub);
    });

    // 骨折閉鎖／開放
    var showFxOpen = state.woundType === 'fracture' && state.encounter === 'A';
    $('fractureOpenBlock').style.display = showFxOpen ? 'block' : 'none';
    document.querySelectorAll('[data-fx-open]').forEach(function (btn) {
      btn.classList.toggle('active', (btn.getAttribute('data-fx-open') === 'true') === state.fractureOpen);
    });

    // 骨科處置方式
    var showOrtho = (state.woundType === 'fracture' || state.woundType === 'sprain') && state.encounter === 'A';
    $('orthoActionBlock').style.display = showOrtho ? 'block' : 'none';
    if (showOrtho) {
      var opts = state.woundType === 'fracture'
        ? [
            { id: 'splint', label: '副木固定' },
            { id: 'cast', label: '石膏固定' },
            { id: 'reduction', label: '徒手復位' },
            { id: 'observe', label: '保守觀察' }
          ]
        : [
            { id: 'observe', label: '保守／護具' },
            { id: 'splint', label: '副木固定' }
          ];
      if (!opts.some(function (o) { return o.id === state.orthoAction; })) {
        state.orthoAction = opts[0].id;
      }
      $('orthoActionGroup').innerHTML = opts.map(function (o) {
        return '<button type="button" class="seg-btn' + (o.id === state.orthoAction ? ' active' : '') + '" style="flex:1;" data-ortho="' + o.id + '">' + escapeHtml(o.label) + '</button>';
      }).join('');
      $('orthoActionGroup').querySelectorAll('[data-ortho]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.orthoAction = btn.getAttribute('data-ortho');
          renderAll();
        });
      });
    }

    // 深度 / 長度 / BSA
    var isOrificeFb = state.woundType === 'foreign_body_removal' && part.fbMode !== 'skin';
    var showDepth = wMeta.supportsDepth && state.encounter === 'A' && !isOrificeFb;
    $('depthBlock').style.display = showDepth ? 'block' : 'none';
    document.querySelectorAll('[data-depth]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-depth') === state.depth);
    });

    var isBurn = wMeta.isBurn;
    var hideLength = isBurn || state.encounter === 'S' || isOrificeFb ||
      state.woundType === 'fracture' || state.woundType === 'sprain' ||
      (state.encounter === 'A' && state.woundType === 'contusion') ||
      (state.woundType === 'foreign_body_removal' && state.depth === 'deep');
    $('lengthBlock').style.display = hideLength ? 'none' : 'block';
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

    var primaryIcd = DATA.resolvePrimaryIcd(part, state.woundType, state.encounter, state.statuses, {
      fractureOpen: state.fractureOpen,
      fbEyeSub: state.fbEyeSub
    });
    var associated = DATA.resolveAssociatedCodes(part, state.woundType, state.encounter, state.statuses);
    var nhi = DATA.computeNhiSuggestions({
      part: part,
      woundType: state.woundType,
      encounter: state.encounter,
      depth: state.depth,
      lengthCm: state.lengthCm,
      burnBsa: state.burnBsa,
      fractureOpen: state.fractureOpen,
      orthoAction: state.orthoAction,
      fbEyeSub: state.fbEyeSub,
      statuses: state.statuses
    });

    // Summary banner
    $('summaryTitle').textContent = wMeta.name + ' · ' + part.name;
    var metaTags = [
      '<span class="region-tag">七區：' + escapeHtml(region.name) + '</span>',
      part.isFace ? '<span class="region-tag" style="color:var(--danger);border-color:var(--danger-line);background:var(--danger-bg);">臉部外傷</span>' : '',
      '<span>' + escapeHtml(encObj.short) + '</span>',
      wMeta.isBurn ? ('<span>' + escapeHtml(bsaLabels[state.burnBsa]) + '</span>') : '',
      (state.woundType === 'fracture' && state.encounter === 'A') ? ('<span>' + (state.fractureOpen ? '開放性骨折' : '閉鎖性骨折') + '</span>') : '',
      (!wMeta.isBurn && state.woundType !== 'fracture' && state.woundType !== 'sprain' && !(state.woundType === 'foreign_body_removal' && part.fbMode !== 'skin')) ? ('<span>' + state.lengthCm + ' cm</span>') : ''
    ].filter(Boolean).join(' · ');
    $('summaryMeta').innerHTML = metaTags;

    // A. Primary ICD-10
    if (primaryIcd.notApplicable) {
      $('primaryIcdArea').innerHTML = '<div class="empty-hint">' + escapeHtml(primaryIcd.zh) + ' — ' + escapeHtml(primaryIcd.en) + '</div>';
    } else {
      var phaseKeys = primaryIcd.variants.B ? ['A', 'B', 'D', 'S'] : ['A', 'D', 'S'];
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
        '<div class="phase-row' + (phaseKeys.length === 4 ? ' cols-4' : '') + '">' +
          phaseKeys.map(function (ch) {
            var label = (primaryIcd.variantLabels && primaryIcd.variantLabels[ch]) || (ch === 'A' ? '初期照護 A' : (ch === 'D' ? '後續照護 D' : '後遺症 S'));
            var c = primaryIcd.variants[ch];
            return '<div class="phase-card' + (ch === active7 ? ' active' : '') + '">' +
              '<div><div class="phase-label">' + escapeHtml(label) + '</div><div class="phase-code mono">' + escapeHtml(c) + '</div></div>' +
              '<button type="button" class="btn-copy" data-copy="' + escapeHtml(c) + '">複製</button>' +
            '</div>';
          }).join('') +
        '</div>';
    }

    // B. Associated ICD-10
    if (associated.length === 0) {
      $('assocIcdArea').innerHTML = '<div class="empty-hint">目前未勾選感染／膿瘍／異物／術後感染／破傷風等狀態。若有紅腫熱痛或化膿，請在左側勾選自動帶出 Cellulitis（L03.xxx）或 Abscess（L02.xxx）。</div>';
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
      nhiHtml = '<div class="empty-hint">目前條件無建議之特定處置碼（如單純閉鎖性挫傷／保守扭傷）。</div>';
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
    $('checklistArea').innerHTML = checklistItems.map(function (t) { return '<li>' + escapeHtml(t) + '</li>'; }).join('');

    // D. Medications
    renderMedications(part);
  }

  function renderMedications(part) {
    var recs = DATA.recommendMedications({
      part: part,
      woundType: state.woundType,
      fractureOpen: state.fractureOpen,
      statuses: state.statuses
    });
    $('toggleAllMedsBtn').textContent = state.showAllMeds ? '僅顯示當前情境建議' : '顯示全部 ' + DATA.medications.length + ' 項藥品';

    var listToRender = [];
    if (state.showAllMeds) {
      var recMap = {};
      recs.forEach(function (r) { recMap[r.med.id] = r; });
      DATA.medications.forEach(function (m) {
        listToRender.push(recMap[m.id] || { med: m, priority: 'normal', reason: m.indications });
      });
    } else {
      listToRender = recs;
    }

    if (listToRender.length === 0) {
      $('medsArea').innerHTML = '<div class="empty-hint">目前情境無特定必備抗生素／破傷風藥品建議；可點右上角「顯示全部 ' + DATA.medications.length + ' 項藥品」快查。</div>';
      return;
    }

    $('medsArea').innerHTML = listToRender.map(function (item) {
      var m = item.med;
      var cls = item.priority === 'first' ? 'priority-first' : (item.priority === 'eval' ? 'priority-eval' : '');
      var badge = item.priority === 'first' ? '<span class="tag-badge" style="color:var(--accent);border-color:var(--soft-strong);">情境首選</span>'
        : (item.priority === 'eval' ? '<span class="tag-badge" style="color:var(--amber);border-color:var(--amber-line);">依史評估</span>'
        : (item.priority === 'alt' ? '<span class="tag-badge">替代／選項</span>' : '<span class="tag-badge">' + escapeHtml(m.categoryLabel) + '</span>'));
      var codePills = m.nhiCodes.map(function (c) {
        return '<button type="button" class="med-code-pill mono" data-copy="' + escapeHtml(c) + '" title="點擊複製健保藥品碼">' + escapeHtml(c) + ' 複製</button>';
      }).join('');
      return '<div class="med-card ' + cls + '">' +
        '<div>' +
          '<div class="med-name">' + escapeHtml(m.name) + badge + '</div>' +
          '<div class="med-spec">' + escapeHtml(m.spec) + '</div>' +
          '<div class="med-codes-row">' + codePills + '</div>' +
          '<div class="med-reason">● ' + escapeHtml(item.reason) + '</div>' +
          '<div class="med-dosing">用法：' + escapeHtml(m.dosing) + ' ｜ 注意：' + escapeHtml(m.caution) + '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function renderBasket() {
    var area = $('basketArea');
    var miniBar = $('basketMiniBar');
    var copyBtn = $('copySummaryBtn');
    var clearBtn = $('clearBasketBtn');
    var addBtn = $('addToBasketBtn');

    addBtn.textContent = state.basket.length > 0 ? ('＋ 加入清單 (' + state.basket.length + ')') : '＋ 加入清單';

    if (state.basket.length === 0) {
      miniBar.style.display = 'none';
      miniBar.innerHTML = '';
      copyBtn.style.display = 'none';
      clearBtn.style.display = 'none';
      area.innerHTML = '<div class="empty-hint">若病患同時有 2 處以上傷口，請依序點選後按「＋ 加入清單」（或開啟左側「⚡ 連點直接加入多處清單」），系統會自動依台灣健保「全身七區」計算同區併計長度與跨區處置碼數量。</div>';
      return;
    }

    copyBtn.style.display = 'inline-block';
    clearBtn.style.display = 'inline-block';

    var agg = DATA.aggregateMultiWounds(state.basket);
    var summaryText = buildFullSummaryText(agg);

    // Top live mini-bar
    miniBar.style.display = 'flex';
    var miniChips = state.basket.map(function (it, idx) {
      var w = DATA.woundTypeMap[it.woundType];
      return '<span class="mini-chip">' +
        escapeHtml(it.part.name + '·' + w.name) +
        '<button type="button" class="mini-rm" data-remove="' + idx + '" title="移除">×</button>' +
      '</span>';
    }).join('');
    var procText = agg.combinedProcedures.length
      ? agg.combinedProcedures.map(function (cp) { return '<span class="mono">' + escapeHtml(formatCombinedProc(cp)) + '</span>'; }).join('、')
      : '無特定創傷處置碼';
    miniBar.innerHTML =
      '<div class="mini-bar-top">' +
        '<span class="mini-bar-title">已加入 ' + state.basket.length + ' 處傷病 · 共 ' + agg.regionSummaries.length + ' 個健保區</span>' +
        '<div class="mini-bar-actions">' +
          '<button type="button" class="chip-btn" id="miniJumpBtn">查看七區明細 ↓</button>' +
          '<button type="button" class="btn-copy" id="miniCopyBtn">複製摘要</button>' +
          '<button type="button" class="btn-ghost" id="miniClearBtn">清空清單</button>' +
        '</div>' +
      '</div>' +
      '<div class="mini-bar-chips">' + miniChips + '</div>' +
      '<div class="mini-procs">彙整處置碼：' + procText + '</div>';

    $('miniJumpBtn').addEventListener('click', function () {
      $('basketSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('miniCopyBtn').addEventListener('click', function () {
      copyText(summaryText, '完整病歷＋申報摘要');
    });
    $('miniClearBtn').addEventListener('click', function () {
      state.basket = [];
      renderBasket();
      renderAtlas();
      showToast('已清空多處傷口清單');
    });

    var itemsHtml = state.basket.map(function (it, idx) {
      var w = DATA.woundTypeMap[it.woundType];
      var r = DATA.nhiRegions[it.part.nhiRegion];
      var sizeText = w.isBurn ? it.burnBsaLabel : (w.id === 'fracture' ? (it.fractureOpen ? '開放' : '閉鎖') : (w.id === 'sprain' || w.id === 'foreign_body_removal' ? w.en : (it.lengthCm + ' cm')));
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
        : '不建議申報創傷處置碼';
      var noteHtml = (rs.notes && rs.notes.length)
        ? rs.notes.map(function (n) { return '<div class="merge-note">※ ' + escapeHtml(n) + '</div>'; }).join('')
        : '';
      return '<div class="' + cls + '">' +
        '<div><strong>[' + escapeHtml(rs.region.name) + ']</strong> ' + rs.items.length + ' 處傷病' +
          (rs.totalLength > 0 ? '，有效計長 <strong>' + rs.totalLength + ' cm</strong>' : '') + badge +
        '</div>' +
        '<div style="margin-top:3px;">→ 建議申報：' + codes + '</div>' +
        noteHtml +
      '</div>';
    }).join('');

    var combinedHtml = agg.combinedProcedures.length
      ? '<div class="section-subhead">跨區彙整申報數量</div><div class="mini-procs" style="padding:8px 11px;border-radius:9px;background:var(--soft);border:1px solid var(--soft-strong);">' +
          agg.combinedProcedures.map(function (cp) {
            return '<span class="mono">' + escapeHtml(formatCombinedProc(cp)) + '</span>' + (cp.regions.length ? ' <span style="font-size:11.5px;color:var(--muted);font-weight:500;">(' + escapeHtml(cp.regions.join('、')) + ')</span>' : '');
          }).join('　｜　') +
        '</div>'
      : '';

    area.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:6px;">' + itemsHtml + '</div>' +
      '<div class="section-subhead">健保七區合併試算</div>' +
      mergeHtml +
      combinedHtml +
      '<div class="emr-preview mono">' + escapeHtml(summaryText) + '</div>';

    document.querySelectorAll('[data-remove]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-remove'), 10);
        state.basket.splice(idx, 1);
        renderBasket();
        renderAtlas();
      });
    });

    copyBtn.onclick = function () {
      copyText(summaryText, '完整病歷＋申報摘要');
    };
  }

  function renderAll() {
    renderPresetsAndFavorites();
    renderAtlas();
    renderControls();
    renderResults();
    renderBasket();
  }

  function init() {
    loadFavorites();

    var savedTheme = null;
    try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (savedTheme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      $('themeToggle').textContent = '淺色模式';
    }
    $('themeToggle').addEventListener('click', function () {
      var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        $('themeToggle').textContent = '深色模式';
        try { localStorage.setItem(THEME_KEY, 'light'); } catch (e) {}
      } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        $('themeToggle').textContent = '淺色模式';
        try { localStorage.setItem(THEME_KEY, 'dark'); } catch (e) {}
      }
    });

    document.querySelectorAll('[data-orientation]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.orientation = btn.getAttribute('data-orientation');
        state.zoomView = 'full';
        renderAll();
      });
    });

    document.querySelectorAll('#zoomBar [data-zoom]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.zoomView = btn.getAttribute('data-zoom');
        renderAll();
      });
    });

    $('partSearch').addEventListener('input', function (e) {
      state.searchQuery = e.target.value;
      renderAtlas();
    });

    // '/' 快捷鍵聚焦搜尋框
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        $('partSearch').focus();
      }
    });

    document.querySelectorAll('[data-eye-fb]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.fbEyeSub = btn.getAttribute('data-eye-fb');
        renderAll();
      });
    });

    document.querySelectorAll('[data-fx-open]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.fractureOpen = btn.getAttribute('data-fx-open') === 'true';
        renderAll();
      });
    });

    document.querySelectorAll('[data-depth]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.depth = btn.getAttribute('data-depth');
        renderAll();
      });
    });

    document.querySelectorAll('#lengthBlock [data-len]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lengthCm = parseFloat(btn.getAttribute('data-len'));
        renderAll();
      });
    });
    // 單一事件委派處理所有複製按鈕
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
      if (btn) {
        var val = btn.getAttribute('data-copy');
        copyText(val, val);
      }
    });

    // 全站一鍵清空
    $('resetAllBtn').addEventListener('click', resetAll);

    // 連點直接加入多處清單
    $('multiClickToggle').addEventListener('change', function (e) {
      state.multiClickMode = e.target.checked;
      showToast(state.multiClickMode ? '已開啟連點模式：點身體部位即自動加入清單' : '已關閉連點模式');
    });

    $('lengthInput').addEventListener('input', function (e) {
      var val = parseFloat(e.target.value);
      if (!isNaN(val) && val > 0) {
        state.lengthCm = val;
        syncLengthChips();
        renderResults();
      }
    });

    document.querySelectorAll('#burnBlock [data-bsa]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.burnBsa = btn.getAttribute('data-bsa');
        renderAll();
      });
    });

    $('toggleAllMedsBtn').addEventListener('click', function () {
      state.showAllMeds = !state.showAllMeds;
      renderResults();
    });

    $('includeMedsInSummary').addEventListener('change', function (e) {
      state.includeMedsInSummary = e.target.checked;
      renderBasket();
    });

    $('saveFavBtn').addEventListener('click', function () {
      var part = DATA.bodyParts[state.selectedPartId];
      var wMeta = DATA.woundTypeMap[state.woundType];
      var label = part.name + '·' + wMeta.name;
      state.favorites.unshift({
        label: label,
        config: {
          partId: state.selectedPartId,
          woundType: state.woundType,
          encounter: state.encounter,
          depth: state.depth,
          lengthCm: state.lengthCm,
          burnBsa: state.burnBsa,
          fractureOpen: state.fractureOpen,
          orthoAction: state.orthoAction,
          fbEyeSub: state.fbEyeSub,
          statuses: Array.from(state.statuses)
        }
      });
      if (state.favorites.length > 8) state.favorites.length = 8;
      saveFavorites();
      renderPresetsAndFavorites();
      showToast('已收藏「' + label + '」');
    });

    $('addToBasketBtn').addEventListener('click', addCurrentToBasket);

    $('clearBasketBtn').addEventListener('click', function () {
      state.basket = [];
      renderBasket();
      renderAtlas();
      showToast('已清空多處傷口清單');
    });

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
