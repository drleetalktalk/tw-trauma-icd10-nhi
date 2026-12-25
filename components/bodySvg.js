/*
 * 互動式人體部位 SVG 圖譜
 * ------------------------------------------------------------
 * 支援視圖：
 *  - front：全身正面（圖左 = 病人右側，圖右 = 病人左側）
 *  - back ：全身背面（圖左 = 病人左側，圖右 = 病人右側）
 *  - head ：頭臉頸局部放大（頭皮、額頭臉頰、左右眼周、鼻、左右耳、嘴唇、頸）
 *  - hand_r / hand_l：右手／左手局部放大（手腕、手掌、拇指、食指、中指、無名指、小指）
 *  - foot_r / foot_l：右足／左足局部放大（腳踝、足部、大拇趾、第 2–5 腳趾）
 */
(function (global) {
  'use strict';

  var activeBasketSet = null;

  function attrs(partId, label, selectedId) {
    var active = partId === selectedId ? ' active' : '';
    var inBasket = activeBasketSet && activeBasketSet[partId] ? ' in-basket' : '';
    return 'class="hit-part' + active + inBasket + '" data-part="' + partId + '" role="button" tabindex="0" aria-label="' + label + '"';
  }

  function partTag(tag, attrStr, partId, label, selectedId) {
    var titleText = activeBasketSet && activeBasketSet[partId] ? (label + '（已加入清單）') : label;
    return '<' + tag + ' ' + attrStr + ' ' + attrs(partId, label, selectedId) + '><title>' + titleText + '</title></' + tag + '>';
  }

  function renderFullBody(view, selectedId) {
    var isFront = view === 'front';
    // 視角左右對應（以病人自身為準）
    var leftScreenSide = isFront ? 'r' : 'l';
    var rightScreenSide = isFront ? 'l' : 'r';
    var leftScreenText = isFront ? '病人右側' : '病人左側';
    var rightScreenText = isFront ? '病人左側' : '病人右側';
    var lsLabel = isFront ? '右' : '左';
    var rsLabel = isFront ? '左' : '右';

    var torso = '';
    if (isFront) {
      torso = [
        // 前胸壁（左螢幕=右胸, 右螢幕=左胸）
        partTag('path', 'd="M112,92 L150,92 L150,152 L114,152 Z"', 'chest_front_r', '右前胸壁', selectedId),
        partTag('path', 'd="M150,92 L188,92 L186,152 L150,152 Z"', 'chest_front_l', '左前胸壁', selectedId),
        '<text x="131" y="126" class="svg-label-sm">右胸</text>',
        '<text x="169" y="126" class="svg-label-sm">左胸</text>',
        // 腹壁
        partTag('path', 'd="M114,154 L186,154 L184,216 L116,216 Z"', 'abdomen', '腹壁', selectedId),
        '<text x="150" y="188" class="svg-label">腹壁</text>',
        // 骨盆中區裝飾（點擊導向腹壁/下腹）
        '<path d="M116,218 L184,218 L178,242 L150,254 L122,242 Z" class="svg-bone-hint"/>',
        '<circle cx="150" cy="182" r="2.2" class="svg-detail"/>'
      ].join('');
    } else {
      torso = [
        // 後胸壁／上背（左螢幕=左上背, 右螢幕=右上背）
        partTag('path', 'd="M112,92 L150,92 L150,156 L114,156 Z"', 'chest_back_l', '左後胸壁（上背）', selectedId),
        partTag('path', 'd="M150,92 L188,92 L186,156 L150,156 Z"', 'chest_back_r', '右後胸壁（上背）', selectedId),
        '<text x="131" y="126" class="svg-label-sm">左上背</text>',
        '<text x="169" y="126" class="svg-label-sm">右上背</text>',
        // 下背／腰部
        partTag('path', 'd="M114,158 L186,158 L185,204 L115,204 Z"', 'lower_back', '下背部／腰部', selectedId),
        '<text x="150" y="185" class="svg-label">腰／下背</text>',
        // 臀部（左螢幕=左臀, 右螢幕=右臀）
        partTag('path', 'd="M115,206 L149,206 L149,254 L122,250 Q112,232 115,206 Z"', 'buttock_l', '左臀部', selectedId),
        partTag('path', 'd="M151,206 L185,206 Q188,232 178,250 L151,254 Z"', 'buttock_r', '右臀部', selectedId),
        '<text x="132" y="233" class="svg-label-sm">左臀</text>',
        '<text x="168" y="233" class="svg-label-sm">右臀</text>',
        // 脊椎中心虛線參考
        '<line x1="150" y1="96" x2="150" y2="200" class="svg-spine"/>'
      ].join('');
    }

    var headPart = isFront ? 'face_other' : 'scalp';
    var headLabel = isFront ? '額頭／臉頰／下巴（點右上可放大臉部）' : '頭皮';
    var headShort = isFront ? '臉／頭' : '頭皮';

    return [
      '<svg viewBox="0 0 300 480" class="body-svg" xmlns="http://www.w3.org/2000/svg">',
      // 左右方向標示
      '<text x="58" y="22" class="svg-axis">' + leftScreenText + '</text>',
      '<text x="242" y="22" class="svg-axis">' + rightScreenText + '</text>',
      '<line x1="150" y1="10" x2="150" y2="26" class="svg-axis-line"/>',

      // 頭部與頸部
      partTag('ellipse', 'cx="150" cy="46" rx="23" ry="27"', headPart, headLabel, selectedId),
      '<text x="150" y="50" class="svg-label-sm">' + headShort + '</text>',
      '<g class="svg-zoom-badge" data-zoom="head" role="button" tabindex="0" aria-label="放大頭臉頸">',
      '  <circle cx="182" cy="29" r="10"/><text x="182" y="33" class="svg-zoom-text">＋</text>',
      '  <title>放大頭臉頸部位</title>',
      '</g>',
      partTag('rect', 'x="136" y="73" width="28" height="17" rx="5"', 'neck', '頸部', selectedId),
      '<text x="150" y="85" class="svg-label-xs">頸</text>',

      // 軀幹
      torso,

      // 左側螢幕手臂（正面=右臂, 背面=左臂）
      partTag('path', 'd="M111,92 Q86,93 78,113 L99,124 L111,118 Z"', 'shoulder_' + leftScreenSide, lsLabel + '肩部', selectedId),
      partTag('path', 'd="M78,115 L99,125 L88,166 L67,156 Z"', 'upper_arm_' + leftScreenSide, lsLabel + '上臂', selectedId),
      partTag('path', 'd="M67,158 L88,168 L80,192 L58,182 Z"', 'elbow_' + leftScreenSide, lsLabel + '肘部', selectedId),
      partTag('path', 'd="M58,184 L79,193 L64,234 L46,226 Z"', 'forearm_' + leftScreenSide, lsLabel + '前臂', selectedId),
      partTag('path', 'd="M45,228 L64,236 L58,252 L40,245 Z"', 'wrist_' + leftScreenSide, lsLabel + '手腕', selectedId),
      partTag('path', 'd="M40,247 L58,254 L49,288 Q36,292 31,277 L33,262 Z"', 'hand_' + leftScreenSide, lsLabel + '手掌／手背', selectedId),
      '<g class="svg-zoom-badge" data-zoom="hand_' + leftScreenSide + '" role="button" tabindex="0" aria-label="放大' + lsLabel + '手與手指">',
      '  <circle cx="24" cy="274" r="9.5"/><text x="24" y="278" class="svg-zoom-text">＋</text>',
      '  <title>放大' + lsLabel + '手與各手指</title>',
      '</g>',
      '<text x="78" y="148" class="svg-label-xs" transform="rotate(-66 78 148)">上臂</text>',
      '<text x="61" y="213" class="svg-label-xs" transform="rotate(-66 61 213)">前臂</text>',

      // 右側螢幕手臂（正面=左臂, 背面=右臂）
      partTag('path', 'd="M189,92 Q214,93 222,113 L201,124 L189,118 Z"', 'shoulder_' + rightScreenSide, rsLabel + '肩部', selectedId),
      partTag('path', 'd="M222,115 L201,125 L212,166 L233,156 Z"', 'upper_arm_' + rightScreenSide, rsLabel + '上臂', selectedId),
      partTag('path', 'd="M233,158 L212,168 L220,192 L242,182 Z"', 'elbow_' + rightScreenSide, rsLabel + '肘部', selectedId),
      partTag('path', 'd="M242,184 L221,193 L236,234 L254,226 Z"', 'forearm_' + rightScreenSide, rsLabel + '前臂', selectedId),
      partTag('path', 'd="M255,228 L236,236 L242,252 L260,245 Z"', 'wrist_' + rightScreenSide, rsLabel + '手腕', selectedId),
      partTag('path', 'd="M260,247 L242,254 L251,288 Q264,292 269,277 L267,262 Z"', 'hand_' + rightScreenSide, rsLabel + '手掌／手背', selectedId),
      '<g class="svg-zoom-badge" data-zoom="hand_' + rightScreenSide + '" role="button" tabindex="0" aria-label="放大' + rsLabel + '手與手指">',
      '  <circle cx="276" cy="274" r="9.5"/><text x="276" y="278" class="svg-zoom-text">＋</text>',
      '  <title>放大' + rsLabel + '手與各手指</title>',
      '</g>',
      '<text x="222" y="148" class="svg-label-xs" transform="rotate(66 222 148)">上臂</text>',
      '<text x="239" y="213" class="svg-label-xs" transform="rotate(66 239 213)">前臂</text>',

      // 左側螢幕下肢
      partTag('path', 'd="M114,218 L120,244 L105,260 L105,232 Z"', 'hip_' + leftScreenSide, lsLabel + '髖部', selectedId),
      partTag('path', 'd="M106,246 L147,256 L143,328 L112,328 Z"', 'thigh_' + leftScreenSide, lsLabel + '大腿', selectedId),
      partTag('path', 'd="M112,330 L143,330 L141,356 L112,356 Z"', 'knee_' + leftScreenSide, lsLabel + '膝部', selectedId),
      partTag('path', 'd="M112,358 L141,358 L136,419 L115,419 Z"', 'lower_leg_' + leftScreenSide, lsLabel + '小腿', selectedId),
      partTag('path', 'd="M115,421 L136,421 L136,439 L114,439 Z"', 'ankle_' + leftScreenSide, lsLabel + '腳踝', selectedId),
      partTag('path', 'd="M112,441 L138,441 L138,461 Q118,469 102,459 Q102,447 112,441 Z"', 'foot_' + leftScreenSide, lsLabel + '足部', selectedId),
      '<g class="svg-zoom-badge" data-zoom="foot_' + leftScreenSide + '" role="button" tabindex="0" aria-label="放大' + lsLabel + '足與腳趾">',
      '  <circle cx="88" cy="452" r="9.5"/><text x="88" y="456" class="svg-zoom-text">＋</text>',
      '  <title>放大' + lsLabel + '足與腳趾</title>',
      '</g>',
      '<text x="128" y="294" class="svg-label-xs">大腿</text>',
      '<text x="127" y="347" class="svg-label-xs">膝</text>',
      '<text x="126" y="392" class="svg-label-xs">小腿</text>',

      // 右側螢幕下肢
      partTag('path', 'd="M186,218 L180,244 L195,260 L195,232 Z"', 'hip_' + rightScreenSide, rsLabel + '髖部', selectedId),
      partTag('path', 'd="M194,246 L153,256 L157,328 L188,328 Z"', 'thigh_' + rightScreenSide, rsLabel + '大腿', selectedId),
      partTag('path', 'd="M188,330 L157,330 L159,356 L188,356 Z"', 'knee_' + rightScreenSide, rsLabel + '膝部', selectedId),
      partTag('path', 'd="M188,358 L159,358 L164,419 L185,419 Z"', 'lower_leg_' + rightScreenSide, rsLabel + '小腿', selectedId),
      partTag('path', 'd="M185,421 L164,421 L164,439 L186,439 Z"', 'ankle_' + rightScreenSide, rsLabel + '腳踝', selectedId),
      partTag('path', 'd="M188,441 L162,441 L162,461 Q182,469 198,459 Q198,447 188,441 Z"', 'foot_' + rightScreenSide, rsLabel + '足部', selectedId),
      '<g class="svg-zoom-badge" data-zoom="foot_' + rightScreenSide + '" role="button" tabindex="0" aria-label="放大' + rsLabel + '足與腳趾">',
      '  <circle cx="212" cy="452" r="9.5"/><text x="212" y="456" class="svg-zoom-text">＋</text>',
      '  <title>放大' + rsLabel + '足與腳趾</title>',
      '</g>',
      '<text x="172" y="294" class="svg-label-xs">大腿</text>',
      '<text x="173" y="347" class="svg-label-xs">膝</text>',
      '<text x="174" y="392" class="svg-label-xs">小腿</text>',

      // 底部說明
      '<text x="150" y="476" class="svg-caption">點擊身體部位即可帶出代碼 · 點「＋」可放大頭臉／手／足</text>',
      '</svg>'
    ].join('');
  }

  function renderHeadZoom(selectedId) {
    return [
      '<svg viewBox="0 0 300 320" class="body-svg zoom-svg" xmlns="http://www.w3.org/2000/svg">',
      '<text x="58" y="22" class="svg-axis">病人右側</text>',
      '<text x="242" y="22" class="svg-axis">病人左側</text>',
      // 頭皮
      partTag('path', 'd="M78,108 Q80,34 150,34 Q220,34 222,108 Q186,86 150,86 Q114,86 78,108 Z"', 'scalp', '頭皮', selectedId),
      '<text x="150" y="68" class="svg-label">頭皮</text>',
      // 臉部基底（額頭／臉頰／下巴）
      partTag('path', 'd="M78,110 Q114,88 150,88 Q186,88 222,110 L218,176 Q208,236 150,248 Q92,236 82,176 Z"', 'face_other', '額頭／臉頰／下巴', selectedId),
      '<text x="150" y="114" class="svg-label-sm">額頭／臉頰</text>',
      '<text x="108" y="182" class="svg-label-xs">右頰</text>',
      '<text x="192" y="182" class="svg-label-xs">左頰</text>',
      '<text x="150" y="232" class="svg-label-xs">下巴</text>',
      // 左右耳
      partTag('ellipse', 'cx="67" cy="154" rx="13" ry="26"', 'ear_r', '右耳部', selectedId),
      '<text x="67" y="158" class="svg-label-xs">右耳</text>',
      partTag('ellipse', 'cx="233" cy="154" rx="13" ry="26"', 'ear_l', '左耳部', selectedId),
      '<text x="233" y="158" class="svg-label-xs">左耳</text>',
      // 左右眼瞼與眼周
      partTag('ellipse', 'cx="116" cy="144" rx="22" ry="14"', 'eyelid_r', '右眼瞼及眼周', selectedId),
      '<text x="116" y="148" class="svg-label-xs">右眼周</text>',
      partTag('ellipse', 'cx="184" cy="144" rx="22" ry="14"', 'eyelid_l', '左眼瞼及眼周', selectedId),
      '<text x="184" y="148" class="svg-label-xs">左眼周</text>',
      // 鼻部
      partTag('path', 'd="M150,136 L136,184 Q150,192 164,184 Z"', 'nose', '鼻部', selectedId),
      '<text x="150" y="177" class="svg-label-xs">鼻</text>',
      // 嘴唇
      partTag('ellipse', 'cx="150" cy="208" rx="25" ry="11"', 'lip', '嘴唇', selectedId),
      '<text x="150" y="212" class="svg-label-xs">嘴唇</text>',
      // 頸部
      partTag('path', 'd="M112,246 L188,246 L196,298 L104,298 Z"', 'neck', '頸部', selectedId),
      '<text x="150" y="278" class="svg-label">頸部</text>',
      '</svg>'
    ].join('');
  }

  function renderHandZoom(side, selectedId) {
    var isRight = side === 'r';
    var s = isRight ? 'r' : 'l';
    var sideLabel = isRight ? '右' : '左';
    // 以掌面朝上視角繪製左手，右手用水平翻轉鏡像，拇指永遠符合解剖方向
    var flip = isRight ? 'transform="translate(300,0) scale(-1,1)"' : '';
    // 文字標籤不翻轉，用座標對照
    var labels = isRight
      ? { thumb: [238, 168], index: [195, 76], middle: [152, 58], ring: [112, 74], little: [78, 108], palm: [145, 198], wrist: [145, 272] }
      : { thumb: [62, 168], index: [105, 76], middle: [148, 58], ring: [188, 74], little: [222, 108], palm: [155, 198], wrist: [155, 272] };

    return [
      '<svg viewBox="0 0 300 320" class="body-svg zoom-svg" xmlns="http://www.w3.org/2000/svg">',
      '<text x="150" y="22" class="svg-axis">' + sideLabel + '手（掌面視角）</text>',
      '<g ' + flip + '>',
      // 手腕
      partTag('rect', 'x="110" y="246" width="90" height="46" rx="10"', 'wrist_' + s, sideLabel + '手腕', selectedId),
      // 手掌／手背
      partTag('path', 'd="M96,158 Q96,134 118,132 L198,134 Q216,136 218,162 L212,218 Q208,244 196,244 L114,244 Q98,244 96,216 Z"', 'hand_' + s, sideLabel + '手掌／手背', selectedId),
      // 拇指
      partTag('path', 'd="M96,196 L64,166 Q50,152 62,140 Q74,129 88,144 L108,168 Z"', 'thumb_' + s, sideLabel + '拇指', selectedId),
      // 食指
      partTag('rect', 'x="92" y="46" width="28" height="90" rx="14" transform="rotate(-6 106 90)"', 'index_' + s, sideLabel + '食指', selectedId),
      // 中指
      partTag('rect', 'x="133" y="34" width="30" height="102" rx="15"', 'middle_' + s, sideLabel + '中指', selectedId),
      // 無名指
      partTag('rect', 'x="174" y="46" width="28" height="92" rx="14" transform="rotate(5 188 90)"', 'ring_' + s, sideLabel + '無名指', selectedId),
      // 小指
      partTag('rect', 'x="210" y="76" width="24" height="72" rx="12" transform="rotate(11 222 112)"', 'little_' + s, sideLabel + '小指', selectedId),
      '</g>',
      '<text x="' + labels.thumb[0] + '" y="' + labels.thumb[1] + '" class="svg-label-xs">拇指</text>',
      '<text x="' + labels.index[0] + '" y="' + labels.index[1] + '" class="svg-label-xs">食指</text>',
      '<text x="' + labels.middle[0] + '" y="' + labels.middle[1] + '" class="svg-label-xs">中指</text>',
      '<text x="' + labels.ring[0] + '" y="' + labels.ring[1] + '" class="svg-label-xs">無名</text>',
      '<text x="' + labels.little[0] + '" y="' + labels.little[1] + '" class="svg-label-xs">小指</text>',
      '<text x="' + labels.palm[0] + '" y="' + labels.palm[1] + '" class="svg-label">手掌／手背</text>',
      '<text x="' + labels.wrist[0] + '" y="' + labels.wrist[1] + '" class="svg-label-sm">手腕</text>',
      '<text x="150" y="310" class="svg-caption">指頭傷口可於下方勾選「指甲／甲床受損」細分代碼</text>',
      '</svg>'
    ].join('');
  }

  function renderFootZoom(side, selectedId) {
    var isRight = side === 'r';
    var s = isRight ? 'r' : 'l';
    var sideLabel = isRight ? '右' : '左';
    var flip = isRight ? 'transform="translate(300,0) scale(-1,1)"' : '';
    var greatX = isRight ? 186 : 114;
    var lesserX = isRight ? 124 : 176;

    return [
      '<svg viewBox="0 0 300 320" class="body-svg zoom-svg" xmlns="http://www.w3.org/2000/svg">',
      '<text x="150" y="22" class="svg-axis">' + sideLabel + '足（背側視角）</text>',
      '<g ' + flip + '>',
      // 腳踝
      partTag('rect', 'x="108" y="232" width="84" height="54" rx="14"', 'ankle_' + s, sideLabel + '腳踝', selectedId),
      // 足背／足部
      partTag('path', 'd="M90,126 Q92,98 118,98 L192,102 Q216,108 214,142 L202,216 Q198,232 184,232 L114,232 Q98,232 94,208 Z"', 'foot_' + s, sideLabel + '足部（腳背／腳底）', selectedId),
      // 大拇趾
      partTag('rect', 'x="92" y="42" width="42" height="60" rx="20"', 'great_toe_' + s, sideLabel + '大拇趾', selectedId),
      // 第 2–5 腳趾（共用分類）
      partTag('path', 'd="M140,46 Q152,44 156,56 L156,96 L138,96 L138,56 Q138,48 140,46 Z M160,52 Q170,50 174,60 L174,98 L159,98 Z M178,60 Q188,58 192,68 L192,100 L177,100 Z M196,72 Q206,72 208,82 L208,106 L195,106 Z"', 'lesser_toe_' + s, sideLabel + '第 2–5 腳趾', selectedId),
      '</g>',
      '<text x="' + greatX + '" y="76" class="svg-label-xs">大拇趾</text>',
      '<text x="' + lesserX + '" y="82" class="svg-label-xs">2–5趾</text>',
      '<text x="150" y="172" class="svg-label">足部</text>',
      '<text x="150" y="264" class="svg-label-sm">腳踝</text>',
      '<text x="150" y="310" class="svg-caption">腳趾傷口可於下方勾選「指甲／甲床受損」細分代碼</text>',
      '</svg>'
    ].join('');
  }

  function renderBodySvg(viewMode, selectedId, basketPartIds) {
    activeBasketSet = {};
    if (Array.isArray(basketPartIds)) {
      basketPartIds.forEach(function (id) { activeBasketSet[id] = true; });
    } else if (basketPartIds && typeof basketPartIds.forEach === 'function') {
      basketPartIds.forEach(function (id) { activeBasketSet[id] = true; });
    }
    if (viewMode === 'head') return renderHeadZoom(selectedId);
    if (viewMode === 'hand_r') return renderHandZoom('r', selectedId);
    if (viewMode === 'hand_l') return renderHandZoom('l', selectedId);
    if (viewMode === 'foot_r') return renderFootZoom('r', selectedId);
    if (viewMode === 'foot_l') return renderFootZoom('l', selectedId);
    if (viewMode === 'back') return renderFullBody('back', selectedId);
    return renderFullBody('front', selectedId);
  }

  global.TRAUMA_SVG = {
    renderBodySvg: renderBodySvg
  };
})(window);
