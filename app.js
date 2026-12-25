/*
 * 木子澄安診所 外傷編碼與申報快查系統 — 精簡多處傷口直覺工作流
 */
(function () {
  'use strict';

  var DATA = window.TRAUMA_DATA;
  var SVG = window.TRAUMA_SVG;

  var THEME_KEY = 'trauma_theme';
  var BACK_ONLY_PARTS = ['chest_back_r', 'chest_back_l', 'lower_back', 'buttock_r', 'buttock_l'];
  var FRONT_ONLY_PARTS = ['chest_front_r', 'chest_front_l', 'abdomen'];
  var bsaLabels = { lt11: '<11 BSA', '11_35': '11–35 BSA', '36_50': '36–50 BSA' };

  var uidCounter = 1;
  var state = {
    orientation: 'front',
    zoomView: 'full',
    searchQuery: '',
    wounds: [],
    activeUid: null,
    showAllMeds: false,
    includeMedsInSummary: false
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
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1700);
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

  function syncViewForPart(partId, allowZoom) {
    var p = DATA.bodyParts[partId];
    if (!p) return;
    if (BACK_ONLY_PARTS.indexOf(partId) !== -1) {
      state.orientation = 'back';
      state.zoomView = 'full';
    } else if (FRONT_ONLY_PARTS.indexOf(partId) !== -1) {
      state.orientation = 'front';
      state.zoomView = 'full';
    } else if (allowZoom && p.zoomView) {
      state.zoomView = p.zoomView;
    }
  }

  function getActiveWound() {
    if (!state.activeUid) return null;
    for (var i = 0; i < state.wounds.length; i++) {
      if (state.wounds[i].uid === state.activeUid) return state.wounds[i];
    }
    return null;
  }

  function createWound(partId) {
    return {
      uid: 'w_' + (uidCounter++),
      partId: partId,
      woundType: 'laceration',
      encounter: 'A',
      depth: 'superficial',
      lengthCm: 3,
      burnBsa: 'lt11',
      fractureOpen: false,
      orthoAction: 'splint',
      fbEyeSub: 'cornea',
      statuses: []
    };
  }

  function selectPart(partId, forceNew, allowZoom) {
    var part = DATA.bodyParts[partId];
    if (!part) return;
    syncViewForPart(partId, allowZoom);

    if (!forceNew) {
      var existing = null;
      for (var i = 0; i < state.wounds.length; i++) {
        if (state.wounds[i].partId === partId) { existing = state.wounds[i]; break; }
      }
      if (existing) {
        state.activeUid = existing.uid;
        renderAll();
        return;
      }
    }

    var nw = createWound(partId);
    state.wounds.push(nw);
    state.activeUid = nw.uid;
    showToast('已加入「' + part.name + '」');
    renderAll();
  }

  function removeWound(uid) {
    var idx = -1;
    for (var i = 0; i < state.wounds.length; i++) {
      if (state.wounds[i].uid === uid) { idx = i; break; }
    }
    if (idx === -1) return;
    state.wounds.splice(idx, 1);
    if (state.activeUid === uid) {
      var next = state.wounds[Math.max(0, idx - 1)];
      state.activeUid = next ? next.uid : null;
    }
    renderAll();
  }

  function resetAll() {
    state.orientation = 'front';
    state.zoomView = 'full';
    state.searchQuery = '';
    state.wounds = [];
    state.activeUid = null;
    state.showAllMeds = false;
    $('partSearch').value = '';
    $('medsDetails').open = false;
    $('checklistDetails').open = false;
    renderAll();
    showToast('已一鍵清空');
  }

  function enrichWounds() {
    return state.wounds.map(function (w) {
      var part = DATA.bodyParts[w.partId];
      var primaryIcd = DATA.resolvePrimaryIcd(part, w.woundType, w.encounter, w.statuses, {
        fractureOpen: w.fractureOpen,
        fbEyeSub: w.fbEyeSub
      });
      var associatedCodes = DATA.resolveAssociatedCodes(part, w.woundType, w.encounter, w.statuses);
      var nhi = DATA.computeNhiSuggestions({
        part: part,
        woundType: w.woundType,
        encounter: w.encounter,
        depth: w.depth,
        lengthCm: w.lengthCm,
        burnBsa: w.burnBsa,
        fractureOpen: w.fractureOpen,
        orthoAction: w.orthoAction,
        fbEyeSub: w.fbEyeSub,
        statuses: w.statuses
      });
      return {
        raw: w,
        part: part,
        woundType: w.woundType,
        encounter: w.encounter,
        depth: w.depth,
        lengthCm: w.lengthCm,
        burnBsa: w.burnBsa,
        burnBsaLabel: bsaLabels[w.burnBsa],
        fractureOpen: w.fractureOpen,
        orthoAction: w.orthoAction,
        fbEyeSub: w.fbEyeSub,
        statuses: w.statuses,
        primaryIcd: primaryIcd,
        associatedCodes: associatedCodes,
        nhi: nhi
      };
    });
  }

  function formatCombinedProc(cp) {
    return cp.count > 1 ? (cp.code + ' × ' + cp.count) : cp.code;
  }

  function getAggregatedMeds(enriched) {
    var recMap = {};
    var order = [];
    var rank = { first: 3, eval: 2, alt: 1 };

    enriched.forEach(function (it) {
      var recs = DATA.recommendMedications({
        part: it.part,
        woundType: it.woundType,
        fractureOpen: it.fractureOpen,
        statuses: it.statuses
      });
      recs.forEach(function (r) {
        var id = r.med.id;
        if (!recMap[id]) {
          recMap[id] = { med: r.med, priority: r.priority, reason: r.reason };
          order.push(id);
        } else if (rank[r.priority] > rank[recMap[id].priority]) {
          recMap[id].priority = r.priority;
          recMap[id].reason = r.reason;
        }
      });
    });

    return order.map(function (id) { return recMap[id]; }).sort(function (a, b) {
      return (rank[b.priority] || 0) - (rank[a.priority] || 0);
    });
  }

  function renderAtlas() {
    var activeMode = state.zoomView === 'full' ? state.orientation : state.zoomView;
    var activeWound = getActiveWound();
    var selectedId = activeWound ? activeWound.partId : '';
    var basketPartIds = state.wounds.map(function (w) { return w.partId; });

    $('svgContainer').innerHTML = SVG.renderBodySvg(activeMode, selectedId, basketPartIds);

    document.querySelectorAll('[data-orientation]').forEach(function (btn) {
      btn.classList.toggle('active', state.zoomView === 'full' && btn.getAttribute('data-orientation') === state.orientation);
    });
    document.querySelectorAll('#zoomBar [data-zoom]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-zoom') === state.zoomView);
    });

    var container = $('svgContainer');
    container.querySelectorAll('[data-part]').forEach(function (el) {
      var go = function () { selectPart(el.getAttribute('data-part'), false); };
      el.addEventListener('click', go);
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
    });
    container.querySelectorAll('[data-zoom]').forEach(function (el) {
      var z = function (e) {
        e.stopPropagation();
        state.zoomView = el.getAttribute('data-zoom');
        renderAtlas();
      };
      el.addEventListener('click', z);
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); z(e); }
      });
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
          return ['face_other', 'scalp', 'forearm_r', 'forearm_l', 'hand_r', 'hand_l', 'lower_back', 'ankle_r', 'foot_r'].indexOf(p.id) !== -1;
        });

    $('quickPartList').innerHTML = filtered.map(function (p) {
      var isIn = basketPartIds.indexOf(p.id) !== -1;
      return '<button type="button" class="chip-btn' + (p.id === selectedId || isIn ? ' active' : '') + '" data-quick-part="' + p.id + '">' + escapeHtml(p.name) + '</button>';
    }).join('') || '<span class="field-hint">找不到符合的部位</span>';

    $('quickPartList').querySelectorAll('[data-quick-part]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectPart(btn.getAttribute('data-quick-part'), false, true);
      });
    });
  }

  function renderWoundEditor(it) {
    var w = it.raw;
    var part = it.part;
    var wMeta = DATA.woundTypeMap[w.woundType];
    var isOrificeFb = w.woundType === 'foreign_body_removal' && part.fbMode !== 'skin';
    var showDepth = wMeta.supportsDepth && w.encounter === 'A' && !isOrificeFb;
    var showLength = !wMeta.isBurn && w.encounter !== 'S' && !isOrificeFb &&
      w.woundType !== 'fracture' && w.woundType !== 'sprain' &&
      !(w.encounter === 'A' && w.woundType === 'contusion') &&
      !(w.woundType === 'foreign_body_removal' && w.depth === 'deep');
    var showBurn = wMeta.isBurn && w.encounter === 'A';
    var showFxOpen = w.woundType === 'fracture' && w.encounter === 'A';
    var showOrtho = (w.woundType === 'fracture' || w.woundType === 'sprain') && w.encounter === 'A';
    var showEyeFb = w.woundType === 'foreign_body_removal' && part.fbMode === 'eye';

    var encBtns = DATA.encounterOptions.map(function (o) {
      return '<button type="button" class="chip-btn' + (w.encounter === o.id ? ' active' : '') + '" data-w-enc="' + o.id + '">' + escapeHtml(o.label) + '</button>';
    }).join('');

    var typeBtns = DATA.woundTypes.map(function (t) {
      return '<button type="button" class="chip-btn' + (w.woundType === t.id ? ' active' : '') + '" data-w-type="' + t.id + '">' + t.icon + ' ' + escapeHtml(t.name) + '</button>';
    }).join('');

    var statusHtml = DATA.woundStatuses.filter(function (st) {
      if (st.digitOnly && !part.hasNail) return false;
      if (st.id === 'foreign_body' && !wMeta.supportsFB) return false;
      return true;
    }).map(function (st) {
      var active = w.statuses.indexOf(st.id) !== -1;
      return '<label class="status-pill' + (active ? ' active' : '') + '">' +
        '<input type="checkbox" data-w-status="' + st.id + '" ' + (active ? 'checked' : '') + '>' +
        escapeHtml(st.label) +
      '</label>';
    }).join('');

    var extraRows = '';
    if (showEyeFb) {
      extraRows += '<div class="editor-row"><span class="editor-label">眼部細分</span><div class="editor-chips">' +
        [['cornea', '角膜異物'], ['conj', '結膜囊'], ['skin', '眼瞼皮膚']].map(function (pair) {
          return '<button type="button" class="chip-btn' + (w.fbEyeSub === pair[0] ? ' active' : '') + '" data-w-eyefb="' + pair[0] + '">' + pair[1] + '</button>';
        }).join('') + '</div></div>';
    }
    if (showFxOpen) {
      extraRows += '<div class="editor-row"><span class="editor-label">開放性</span><div class="editor-chips">' +
        '<button type="button" class="chip-btn' + (!w.fractureOpen ? ' active' : '') + '" data-w-fxopen="false">閉鎖性 (A)</button>' +
        '<button type="button" class="chip-btn' + (w.fractureOpen ? ' active' : '') + '" data-w-fxopen="true">開放性 (B)</button>' +
        '</div></div>';
    }
    if (showOrtho) {
      var orthoOpts = w.woundType === 'fracture'
        ? [['splint', '副木固定'], ['cast', '石膏固定'], ['reduction', '徒手復位'], ['observe', '保守觀察']]
        : [['observe', '保守／護具'], ['splint', '副木固定']];
      extraRows += '<div class="editor-row"><span class="editor-label">處置方式</span><div class="editor-chips">' +
        orthoOpts.map(function (pair) {
          return '<button type="button" class="chip-btn' + (w.orthoAction === pair[0] ? ' active' : '') + '" data-w-ortho="' + pair[0] + '">' + pair[1] + '</button>';
        }).join('') + '</div></div>';
    }
    if (showDepth) {
      extraRows += '<div class="editor-row"><span class="editor-label">深度</span><div class="editor-chips">' +
        '<button type="button" class="chip-btn' + (w.depth === 'superficial' ? ' active' : '') + '" data-w-depth="superficial">表淺（皮／皮下）</button>' +
        '<button type="button" class="chip-btn' + (w.depth === 'deep' ? ' active' : '') + '" data-w-depth="deep">深部複雜</button>' +
        '</div></div>';
    }
    if (showLength) {
      extraRows += '<div class="editor-row"><span class="editor-label">長度</span><div class="editor-chips">' +
        '<button type="button" class="chip-btn' + (w.lengthCm < 5 ? ' active' : '') + '" data-w-len="3">&lt;5 cm</button>' +
        '<button type="button" class="chip-btn' + (w.lengthCm >= 5 && w.lengthCm <= 10 ? ' active' : '') + '" data-w-len="7">5–10 cm</button>' +
        '<button type="button" class="chip-btn' + (w.lengthCm > 10 ? ' active' : '') + '" data-w-len="12">&gt;10 cm</button>' +
        '<span class="num-input-wrap"><input type="number" min="0.5" max="100" step="0.5" value="' + w.lengthCm + '" data-w-leninput="1" aria-label="傷口長度"><span>cm</span></span>' +
        '</div></div>';
    }
    if (showBurn) {
      extraRows += '<div class="editor-row"><span class="editor-label">面積</span><div class="editor-chips">' +
        [['lt11', '<11 BSA'], ['11_35', '11–35 BSA'], ['36_50', '36–50 BSA']].map(function (pair) {
          return '<button type="button" class="chip-btn' + (w.burnBsa === pair[0] ? ' active' : '') + '" data-w-bsa="' + pair[0] + '">' + pair[1] + '</button>';
        }).join('') + '</div></div>';
    }

    return '<div class="wound-editor" data-editor-uid="' + w.uid + '">' +
      '<div class="editor-row"><span class="editor-label">型態</span><div class="editor-chips">' + typeBtns + '</div></div>' +
      '<div class="editor-row"><span class="editor-label">階段</span><div class="editor-chips">' + encBtns + '</div></div>' +
      extraRows +
      '<div class="editor-row"><span class="editor-label">狀態</span><div class="editor-chips">' + statusHtml + '</div></div>' +
    '</div>';
  }

  function bindEditorEvents(container) {
    container.querySelectorAll('[data-editor-uid]').forEach(function (ed) {
      var uid = ed.getAttribute('data-editor-uid');
      var w = state.wounds.filter(function (x) { return x.uid === uid; })[0];
      if (!w) return;

      ed.querySelectorAll('[data-w-type]').forEach(function (b) {
        b.addEventListener('click', function () {
          w.woundType = b.getAttribute('data-w-type');
          if (!DATA.woundTypeMap[w.woundType].supportsFB) {
            w.statuses = w.statuses.filter(function (s) { return s !== 'foreign_body'; });
          }
          if (w.woundType === 'fracture' && w.orthoAction === 'observe') w.orthoAction = 'splint';
          if (w.woundType === 'sprain') w.orthoAction = 'observe';
          renderAll();
        });
      });
      ed.querySelectorAll('[data-w-enc]').forEach(function (b) {
        b.addEventListener('click', function () { w.encounter = b.getAttribute('data-w-enc'); renderAll(); });
      });
      ed.querySelectorAll('[data-w-eyefb]').forEach(function (b) {
        b.addEventListener('click', function () { w.fbEyeSub = b.getAttribute('data-w-eyefb'); renderAll(); });
      });
      ed.querySelectorAll('[data-w-fxopen]').forEach(function (b) {
        b.addEventListener('click', function () { w.fractureOpen = b.getAttribute('data-w-fxopen') === 'true'; renderAll(); });
      });
      ed.querySelectorAll('[data-w-ortho]').forEach(function (b) {
        b.addEventListener('click', function () { w.orthoAction = b.getAttribute('data-w-ortho'); renderAll(); });
      });
      ed.querySelectorAll('[data-w-depth]').forEach(function (b) {
        b.addEventListener('click', function () { w.depth = b.getAttribute('data-w-depth'); renderAll(); });
      });
      ed.querySelectorAll('[data-w-len]').forEach(function (b) {
        b.addEventListener('click', function () { w.lengthCm = parseFloat(b.getAttribute('data-w-len')); renderAll(); });
      });
      ed.querySelectorAll('[data-w-bsa]').forEach(function (b) {
        b.addEventListener('click', function () { w.burnBsa = b.getAttribute('data-w-bsa'); renderAll(); });
      });
      var lenInput = ed.querySelector('[data-w-leninput]');
      if (lenInput) {
        lenInput.addEventListener('input', function (e) {
          var v = parseFloat(e.target.value);
          if (!isNaN(v) && v > 0) {
            w.lengthCm = v;
            ed.querySelectorAll('[data-w-len]').forEach(function (b) {
              var bv = parseFloat(b.getAttribute('data-w-len'));
              var active = (bv === 3 && v < 5) || (bv === 7 && v >= 5 && v <= 10) || (bv === 12 && v > 10);
              b.classList.toggle('active', active);
            });
            renderCodingAndSummary();
          }
        });
      }
      ed.querySelectorAll('[data-w-status]').forEach(function (chk) {
        chk.addEventListener('change', function () {
          var sid = chk.getAttribute('data-w-status');
          if (chk.checked && w.statuses.indexOf(sid) === -1) w.statuses.push(sid);
          if (!chk.checked) w.statuses = w.statuses.filter(function (s) { return s !== sid; });
          renderAll();
        });
      });
    });
  }

  function renderWoundList(enriched, agg) {
    var countBadge = $('woundCountBadge');
    var clearBtn = $('clearWoundsBtn');
    var area = $('woundListArea');

    if (enriched.length === 0) {
      countBadge.textContent = '0 處';
      clearBtn.style.display = 'none';
      area.innerHTML = '<div class="empty-hint">點擊左側人體部位直接新增傷口（可連續點選左手、右手、背部等多處）。</div>';
      return;
    }

    countBadge.textContent = enriched.length + ' 處 · ' + agg.regionSummaries.length + ' 區';
    clearBtn.style.display = 'inline-block';

    area.innerHTML = '<div class="wound-list">' + enriched.map(function (it) {
      var w = it.raw;
      var part = it.part;
      var wMeta = DATA.woundTypeMap[w.woundType];
      var region = DATA.nhiRegions[part.nhiRegion];
      var isExp = w.uid === state.activeUid;
      var detailParts = [wMeta.name];
      if (wMeta.isBurn) detailParts.push(bsaLabels[w.burnBsa]);
      else if (w.woundType === 'fracture') detailParts.push(w.fractureOpen ? '開放' : '閉鎖');
      else if (w.woundType !== 'sprain' && !(w.woundType === 'foreign_body_removal' && part.fbMode !== 'skin')) detailParts.push(w.lengthCm + ' cm');
      if (w.statuses.indexOf('infected') !== -1) detailParts.push('感染');
      if (w.statuses.indexOf('abscess') !== -1) detailParts.push('膿瘍');
      if (w.statuses.indexOf('foreign_body') !== -1) detailParts.push('異物');
      if (w.statuses.indexOf('nail_damage') !== -1) detailParts.push('甲床');
      if (w.statuses.indexOf('tetanus') !== -1) detailParts.push('破傷風');

      return '<div class="wound-card' + (isExp ? ' expanded' : '') + '">' +
        '<div class="wound-card-head" data-toggle-uid="' + w.uid + '">' +
          '<div class="wound-head-left">' +
            '<span class="wound-part-name">' + escapeHtml(part.name) + '</span>' +
            '<span class="region-tag">' + escapeHtml(region.shortName) + '</span>' +
            '<span class="wound-summary-pill">' + escapeHtml(detailParts.join(' · ')) + '</span>' +
            (!it.primaryIcd.notApplicable ? '<span class="wound-code-mini mono">' + escapeHtml(it.primaryIcd.code) + '</span>' : '') +
          '</div>' +
          '<div class="wound-head-actions">' +
            '<button type="button" class="btn-mini" data-dup-part="' + part.id + '" title="同一部位再新增另一處傷口">＋ 同部位</button>' +
            '<button type="button" class="btn-mini rm" data-rm-uid="' + w.uid + '" title="移除此傷口">×</button>' +
          '</div>' +
        '</div>' +
        (isExp ? renderWoundEditor(it) : '') +
      '</div>';
    }).join('') + '</div>';

    area.querySelectorAll('[data-toggle-uid]').forEach(function (head) {
      head.addEventListener('click', function (e) {
        if (e.target.closest('button')) return;
        var uid = head.getAttribute('data-toggle-uid');
        state.activeUid = uid;
        var aw = getActiveWound();
        if (aw) syncViewForPart(aw.partId);
        renderAll();
      });
    });
    area.querySelectorAll('[data-dup-part]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        selectPart(b.getAttribute('data-dup-part'), true);
      });
    });
    area.querySelectorAll('[data-rm-uid]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        removeWound(b.getAttribute('data-rm-uid'));
      });
    });

    bindEditorEvents(area);
  }

  function renderCodingAndSummary() {
    var enriched = enrichWounds();
    var icdArea = $('icdResultsArea');
    var nhiArea = $('nhiResultsArea');
    var preview = $('emrPreview');
    var copyBtn = $('copySummaryBtn');
    var medCountBadge = $('medCountBadge');
    var medsArea = $('medsArea');
    var checklistArea = $('checklistArea');

    if (enriched.length === 0) {
      icdArea.innerHTML = '<div class="empty-hint">選擇傷口後將自動列出 ICD-10 診斷碼、感染關聯碼與健保處置碼。</div>';
      nhiArea.innerHTML = '';
      preview.textContent = '尚未選擇傷口，請點擊左側人體部位開始。';
      copyBtn.disabled = true;
      medCountBadge.textContent = '0 項建議';
      $('toggleAllMedsBtn').textContent = state.showAllMeds ? '僅顯示建議' : '顯示全部 ' + DATA.medications.length + ' 項藥品';
      medsArea.innerHTML = state.showAllMeds
        ? renderMedCards(DATA.medications.map(function (m) { return { med: m, priority: 'normal', reason: m.indications }; }))
        : '<div class="empty-hint">選擇傷口後會依情境推薦抗生素與破傷風藥品碼。</div>';
      checklistArea.innerHTML = '<li>選擇傷口後將顯示對應病歷記載檢核重點。</li>';
      return;
    }

    var agg = DATA.aggregateMultiWounds(enriched);
    var medRecs = getAggregatedMeds(enriched);

    // ICD-10 rows
    var icdRows = agg.primaryIcds.map(function (p) {
      return '<div class="code-row">' +
        '<div class="code-row-left"><span class="icd-code mono">' + escapeHtml(p.code) + '</span><span class="tag-badge">主診斷</span><span class="code-desc">' + escapeHtml(p.zh) + '</span></div>' +
        '<button type="button" class="btn-copy" data-copy="' + escapeHtml(p.code) + '">複製</button>' +
      '</div>';
    }).concat(agg.associatedCodes.map(function (a) {
      var cls = a.tone === 'danger' ? 'assoc-danger' : (a.tone === 'warn' ? 'assoc-warn' : 'assoc-info');
      return '<div class="code-row ' + cls + '">' +
        '<div class="code-row-left"><span class="icd-code mono">' + escapeHtml(a.code) + '</span><span class="tag-badge">' + escapeHtml(a.tag) + '</span><span class="code-desc">' + escapeHtml(a.zh) + '</span></div>' +
        '<button type="button" class="btn-copy" data-copy="' + escapeHtml(a.code) + '">複製</button>' +
      '</div>';
    }));

    icdArea.innerHTML = '<div class="subhead"><span>ICD-10-CM 診斷碼</span></div>' +
      '<div class="code-list">' + (icdRows.join('') || '<div class="empty-hint">目前部位無適用診斷碼。</div>') + '</div>';

    // NHI Procedure rows
    var nhiHtml = '<div class="subhead"><span>建議健保處置碼（七區自動併計）</span></div>';
    if (agg.combinedProcedures.length === 0) {
      nhiHtml += '<div class="empty-hint">目前條件無建議申報之特定創傷處置碼（例如單純閉鎖性挫傷／保守扭傷）。</div>';
    } else {
      nhiHtml += '<div class="code-list">' + agg.combinedProcedures.map(function (cp) {
        var display = formatCombinedProc(cp);
        return '<div class="nhi-card">' +
          '<div>' +
            '<div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">' +
              '<span class="nhi-code mono">' + escapeHtml(display) + '</span>' +
              '<span class="nhi-pts">' + escapeHtml(cp.points) + '</span>' +
            '</div>' +
            '<div class="nhi-meta">' + escapeHtml(cp.name) + '</div>' +
            (cp.regions.length ? '<div class="nhi-regions">區域：' + escapeHtml(cp.regions.join('、')) + '</div>' : '') +
          '</div>' +
          '<button type="button" class="btn-copy" data-copy="' + escapeHtml(cp.code) + '">複製</button>' +
        '</div>';
      }).join('') + '</div>';
    }

    // Concise region merge notes + unique critical (danger/warn) alerts only
    var notes = [];
    agg.regionSummaries.forEach(function (rs) {
      (rs.notes || []).forEach(function (n) { notes.push('[' + rs.region.name + '] ' + n); });
    });
    if (notes.length > 0) {
      nhiHtml += '<div class="region-note-box">' + notes.map(escapeHtml).join('<br>') + '</div>';
    }

    var seenAlert = {};
    var critAlerts = [];
    enriched.forEach(function (it) {
      it.nhi.alerts.forEach(function (a) {
        if ((a.level === 'danger' || a.level === 'warn') && !seenAlert[a.text]) {
          seenAlert[a.text] = true;
          critAlerts.push(a);
        }
      });
    });
    nhiHtml += critAlerts.map(function (a) {
      return '<div class="alert-box ' + a.level + '"><span>' + (a.level === 'danger' ? '🚨' : '⚠️') + '</span><span>' + escapeHtml(a.text) + '</span></div>';
    }).join('');
    nhiArea.innerHTML = nhiHtml;

    // EMR summary
    var summaryText = agg.emrSummary;
    if (state.includeMedsInSummary) {
      var firstMeds = medRecs.filter(function (r) { return r.priority === 'first'; });
      if (firstMeds.length > 0) {
        summaryText += '\n建議首選用藥參考：\n' + firstMeds.map(function (r) {
          return '  - ' + r.med.name + '（參考碼 ' + r.med.primaryCode + '）';
        }).join('\n');
      }
    }
    preview.textContent = summaryText;
    copyBtn.disabled = false;
    copyBtn.onclick = function () { copyText(summaryText, '病歷摘要'); };

    // Collapsed medication reference
    medCountBadge.textContent = medRecs.length + ' 項建議';
    $('toggleAllMedsBtn').textContent = state.showAllMeds ? '僅顯示當前建議' : '顯示全部 ' + DATA.medications.length + ' 項藥品';
    var medsToShow = state.showAllMeds
      ? DATA.medications.map(function (m) {
          var found = medRecs.filter(function (r) { return r.med.id === m.id; })[0];
          return found || { med: m, priority: 'normal', reason: m.indications };
        })
      : medRecs;
    medsArea.innerHTML = medsToShow.length > 0
      ? renderMedCards(medsToShow)
      : '<div class="empty-hint">目前情境無特定必備抗生素／破傷風藥品建議；可點右上角顯示全部 9 項藥品。</div>';

    // Collapsed checklist
    var seenCk = {};
    var ckList = [];
    enriched.forEach(function (it) {
      it.nhi.clinicalChecklist.forEach(function (t) {
        if (!seenCk[t]) { seenCk[t] = true; ckList.push(t); }
      });
    });
    checklistArea.innerHTML = (ckList.length ? ckList : ['記錄受傷機轉、距受傷時間、過敏史與傷口部位／大小／深度。']).map(function (t) {
      return '<li>' + escapeHtml(t) + '</li>';
    }).join('');
  }

  function renderMedCards(list) {
    return list.map(function (item) {
      var m = item.med;
      var cls = item.priority === 'first' ? 'priority-first' : (item.priority === 'eval' ? 'priority-eval' : '');
      var badge = item.priority === 'first' ? '<span class="tag-badge" style="color:var(--accent);border-color:var(--soft-strong);margin-left:6px;">首選</span>'
        : (item.priority === 'eval' ? '<span class="tag-badge" style="color:var(--amber);border-color:var(--amber-line);margin-left:6px;">依史評估</span>'
        : (item.priority === 'alt' ? '<span class="tag-badge" style="margin-left:6px;">替代</span>' : ''));
      var pills = m.nhiCodes.map(function (c) {
        return '<button type="button" class="med-code-pill mono" data-copy="' + escapeHtml(c) + '">' + escapeHtml(c) + ' 複製</button>';
      }).join('');
      return '<div class="med-card ' + cls + '">' +
        '<div class="med-name">' + escapeHtml(m.name) + badge + '</div>' +
        '<div class="med-spec">' + escapeHtml(m.spec) + '</div>' +
        '<div class="med-codes-row">' + pills + '</div>' +
        '<div class="med-reason">● ' + escapeHtml(item.reason) + '</div>' +
        '<div class="med-dosing">用法：' + escapeHtml(m.dosing) + ' ｜ ' + escapeHtml(m.caution) + '</div>' +
      '</div>';
    }).join('');
  }

  function renderAll() {
    var enriched = enrichWounds();
    var agg = enriched.length ? DATA.aggregateMultiWounds(enriched) : { regionSummaries: [] };
    renderAtlas();
    renderWoundList(enriched, agg);
    renderCodingAndSummary();
  }

  function init() {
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

    $('resetAllBtn').addEventListener('click', resetAll);
    $('clearWoundsBtn').addEventListener('click', resetAll);

    document.querySelectorAll('[data-orientation]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.orientation = btn.getAttribute('data-orientation');
        state.zoomView = 'full';
        renderAtlas();
      });
    });

    document.querySelectorAll('#zoomBar [data-zoom]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.zoomView = btn.getAttribute('data-zoom');
        renderAtlas();
      });
    });

    $('partSearch').addEventListener('input', function (e) {
      state.searchQuery = e.target.value;
      renderAtlas();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        $('partSearch').focus();
      }
    });

    $('includeMedsInSummary').addEventListener('change', function (e) {
      state.includeMedsInSummary = e.target.checked;
      renderCodingAndSummary();
    });

    $('toggleAllMedsBtn').addEventListener('click', function () {
      state.showAllMeds = !state.showAllMeds;
      renderCodingAndSummary();
    });

    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
      if (btn) {
        var val = btn.getAttribute('data-copy');
        copyText(val, val);
      }
    });

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
