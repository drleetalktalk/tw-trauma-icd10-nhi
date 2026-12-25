/*
 * 台灣健保外傷申報標準與處置碼建議規則引擎
 * ------------------------------------------------------------
 * 說明：
 * 1. 處置碼點數參考「全民健康保險醫療服務給付項目及支付標準」（第二部第二章第六節）。
 *    實際給付點數會隨健保署公告與西醫基層總額規定微調，本檔可隨時於 GitHub 更新。
 * 2. 支援：
 *    - 主診斷 ICD-10-CM 完整 7 碼組裝（含異物、甲床受損、初診 A / 複診 D / 後遺症 S）
 *    - 關聯併發症診斷碼（Cellulitis L03.xxx、Abscess L02.xxx、術後感染 T81.41XA、破傷風 Z23 等）
 *    - 單一傷口處置碼建議與核刪防呆提醒
 *    - 多處傷口「全身七區」長度自動併計
 */
(function (global) {
  'use strict';

  var woundTypes = [
    { id: 'abrasion', name: '擦傷', en: 'Abrasion', isOpen: false, isBurn: false, supportsDepth: false, supportsFB: false, icon: '🩹' },
    { id: 'contusion', name: '挫傷／瘀傷', en: 'Contusion', isOpen: false, isBurn: false, supportsDepth: false, supportsFB: false, icon: '🟣' },
    { id: 'laceration', name: '撕裂傷', en: 'Laceration', isOpen: true, isBurn: false, supportsDepth: true, supportsFB: true, icon: '✂️' },
    { id: 'puncture', name: '穿刺傷', en: 'Puncture wound', isOpen: true, isBurn: false, supportsDepth: true, supportsFB: true, icon: '📌' },
    { id: 'bite', name: '咬傷', en: 'Open bite', isOpen: true, isBurn: false, supportsDepth: true, supportsFB: false, icon: '🦷' },
    { id: 'burn1', name: '一度燒燙傷', en: '1st-degree burn', isOpen: false, isBurn: true, supportsDepth: false, supportsFB: false, icon: '🔥' },
    { id: 'burn2', name: '二度燒燙傷', en: '2nd-degree burn', isOpen: false, isBurn: true, supportsDepth: false, supportsFB: false, icon: '🔥' },
    { id: 'burn3', name: '三度燒燙傷', en: '3rd-degree burn', isOpen: false, isBurn: true, supportsDepth: false, supportsFB: false, icon: '🔥' }
  ];

  var woundTypeMap = {};
  woundTypes.forEach(function (w) { woundTypeMap[w.id] = w; });

  var encounterOptions = [
    { id: 'A', label: '初診積極處理', seventh: 'A', short: '初診 (A)' },
    { id: 'D_dressing', label: '複診換藥', seventh: 'D', short: '複診換藥 (D)' },
    { id: 'D_suture', label: '複診拆線', seventh: 'D', short: '複診拆線 (D)' },
    { id: 'S', label: '後遺症', seventh: 'S', short: '後遺症 (S)' }
  ];

  var woundStatuses = [
    { id: 'infected', label: '合併感染／紅腫熱痛', badge: 'Cellulitis', hint: '帶出對應部位 L03.xxx 蜂窩性組織炎' },
    { id: 'abscess', label: '合併化膿／局部膿瘍', badge: 'Abscess', hint: '帶出對應部位 L02.xxx + 48007C' },
    { id: 'foreign_body', label: '傷口內有異物', badge: 'Foreign Body', hint: '切換為 with foreign body 並附 Z18.89' },
    { id: 'nail_damage', label: '指甲／甲床受損', badge: 'Nail Damage', hint: '僅適用於手指／腳趾傷口', digitOnly: true },
    { id: 'postop_infection', label: '術後／處置後感染', badge: 'T81.41XA', hint: '帶出表淺切口處置後感染碼' },
    { id: 'tetanus', label: '需追加破傷風疫苗', badge: 'TT / TIG', hint: '帶出 Z23 並提醒 TT / TIG 評估' }
  ];

  var nhiCodes = {
    '48001C': { code: '48001C', name: '淺部創傷處理（傷口小於 5 公分）', points: '420 點', desc: '含清潔、局部麻醉、縫合、結紮、擴創處理（限初診）' },
    '48002C': { code: '48002C', name: '淺部創傷處理（傷口 5–10 公分）', points: '562 點', desc: '含清潔、局部麻醉、縫合、結紮、擴創處理（限初診）' },
    '48003C': { code: '48003C', name: '淺部創傷處理（傷口大於 10 公分）', points: '739 點', desc: '含清潔、局部麻醉、縫合、結紮、擴創處理（限初診）' },
    '48004C': { code: '48004C', name: '深部複雜創傷處理（傷口 5 公分以下）', points: '2,419 點（基層 2,016 點）', desc: '深及肌肉、神經、肌腱、骨膜；含縫合、結紮、擴創' },
    '48005C': { code: '48005C', name: '深部複雜創傷處理（傷口 5–10 公分）', points: '3,043 點（基層 2,536 點）', desc: '深及肌肉、神經、肌腱、骨膜；含縫合、結紮、擴創' },
    '48006C': { code: '48006C', name: '深部複雜創傷處理（傷口 10 公分以上）', points: '4,792 點（基層 3,993 點）', desc: '深及肌肉、神經、肌腱、骨膜；含縫合、結紮、擴創' },
    '48007C': { code: '48007C', name: '小膿瘍切開（每顆，上限 5 個）', points: '194 點／個', desc: '局部膿瘍切開引流（I&D），超過 5 個以 5 個計算' },
    '48011C': { code: '48011C', name: '小換藥（小於 10 公分）', points: '56 點（基層加計 40%）', desc: '複診換藥或單純表淺傷口包紮換藥' },
    '48012C': { code: '48012C', name: '中換藥（10–20 公分）', points: '76 點（基層加計 20%）', desc: '複診換藥或中範圍表淺傷口包紮' },
    '48013C': { code: '48013C', name: '大換藥（大於 20 公分）', points: '125 點', desc: '複診換藥或大範圍傷口換藥' },
    '48014C': { code: '48014C', name: '皮面創傷處理（<11 BSA，相當半肢）', points: '2,417 點', desc: '火、燙、電、凍、化學燒灼傷處理及換藥（>25 cm² 建議附照）' },
    '48015C': { code: '48015C', name: '皮面創傷處理（11–35 BSA，相當一肢）', points: '依最新公告點數', desc: '火、燙、電、凍、化學燒灼傷處理及換藥，請核對基層適應症' },
    '48016C': { code: '48016C', name: '皮面創傷處理（36–50 BSA，相當二肢）', points: '依最新公告點數', desc: '大面積燒燙傷；急診評估是否符合轉診燒傷中心標準' },
    '48022C': { code: '48022C', name: '臉部創傷處理（小於 5 公分）', points: '1,566 點', desc: '縫合包含皮膚及皮下層（含縫合、結紮、擴創）' },
    '48023C': { code: '48023C', name: '臉部創傷處理（5–10 公分）', points: '2,515 點', desc: '縫合包含皮膚及皮下層（含縫合、結紮、擴創）' },
    '48024C': { code: '48024C', name: '臉部創傷處理（超過 10 公分）', points: '3,249 點', desc: '縫合包含皮膚及皮下層（含縫合、結紮、擴創）' },
    '48025C': { code: '48025C', name: '拆線（傷口小於 10 公分）', points: '依最新公告點數', desc: '門診／診所常規傷口拆線（次）' },
    '48026C': { code: '48026C', name: '拆線（傷口 10 公分以上）', points: '依最新公告點數', desc: '門診／診所大傷口拆線（次）' },
    '48033C': { code: '48033C', name: '深部複雜臉部創傷處理（小於 5 公分）', points: '2,445 點', desc: '縫合含皮膚、皮下、肌膜及肌肉層；須附照片與手術紀錄' },
    '48034C': { code: '48034C', name: '深部複雜臉部創傷處理（5–10 公分）', points: '3,534 點', desc: '縫合含皮膚、皮下、肌膜及肌肉層；須附照片與手術紀錄' },
    '48035C': { code: '48035C', name: '深部複雜臉部創傷處理（超過 10 公分）', points: '4,101 點', desc: '縫合含皮膚、皮下、肌膜及肌肉層；須附照片與手術紀錄' }
  };

  function getEncounterSeventhChar(encounterId) {
    if (encounterId === 'D_dressing' || encounterId === 'D_suture') return 'D';
    if (encounterId === 'S') return 'S';
    return 'A';
  }

  function hasStatus(statuses, id) {
    if (!statuses) return false;
    if (typeof statuses.has === 'function') return statuses.has(id);
    return Array.isArray(statuses) && statuses.indexOf(id) !== -1;
  }

  function resolvePrimaryIcd(part, woundType, encounterId, statuses) {
    var wMeta = woundTypeMap[woundType] || woundTypeMap.laceration;
    var seventh = getEncounterSeventhChar(encounterId);
    var useFB = hasStatus(statuses, 'foreign_body') && wMeta.supportsFB;
    var useNail = hasStatus(statuses, 'nail_damage') && part.hasNail;

    var key = woundType;
    var detailZh = wMeta.name;
    var detailEn = wMeta.en;

    if (woundType === 'laceration') {
      key = useFB ? 'lac_w' : 'lac_wo';
      detailZh = useFB ? '撕裂傷伴有異物' : '撕裂傷未伴有異物';
      detailEn = useFB ? 'Laceration with foreign body' : 'Laceration without foreign body';
      if (useNail && part.icd[key + '_nail']) {
        key += '_nail';
        detailZh += '，伴指甲受損';
        detailEn += ' with damage to nail';
      } else if (part.hasNail) {
        detailZh += '，未伴指甲受損';
        detailEn += ' without damage to nail';
      }
    } else if (woundType === 'puncture') {
      key = useFB ? 'punc_w' : 'punc_wo';
      detailZh = useFB ? '穿刺傷伴有異物' : '穿刺傷未伴有異物';
      detailEn = useFB ? 'Puncture wound with foreign body' : 'Puncture wound without foreign body';
      if (useNail && part.icd[key + '_nail']) {
        key += '_nail';
        detailZh += '，伴指甲受損';
        detailEn += ' with damage to nail';
      } else if (part.hasNail) {
        detailZh += '，未伴指甲受損';
        detailEn += ' without damage to nail';
      }
    } else if (woundType === 'bite') {
      key = 'bite';
      detailZh = '開放性咬傷';
      detailEn = 'Open bite';
      if (useNail && part.icd.bite_nail) {
        key = 'bite_nail';
        detailZh += '，伴指甲受損';
        detailEn += ' with damage to nail';
      } else if (part.hasNail) {
        detailZh += '，未伴指甲受損';
        detailEn += ' without damage to nail';
      }
    } else if (woundType === 'contusion') {
      if (useNail && part.icd.contusion_nail) {
        key = 'contusion_nail';
        detailZh = '挫傷，伴指甲受損';
        detailEn = 'Contusion with damage to nail';
      } else if (part.hasNail) {
        detailZh = '挫傷，未伴指甲受損';
        detailEn = 'Contusion without damage to nail';
      }
    }

    var base = part.icd[key] || part.icd.lac_wo;
    var code = base + seventh;
    var phaseText = seventh === 'A' ? '初期照護' : (seventh === 'D' ? '後續照護' : '後遺症');

    return {
      code: code,
      base: base,
      seventh: seventh,
      variants: {
        A: base + 'A',
        D: base + 'D',
        S: base + 'S'
      },
      zh: part.name + detailZh + '（' + phaseText + '）',
      en: detailEn + ' of ' + part.enName.toLowerCase() + ', ' + (seventh === 'A' ? 'initial encounter' : (seventh === 'D' ? 'subsequent encounter' : 'sequela'))
    };
  }

  function resolveAssociatedCodes(part, woundType, encounterId, statuses) {
    var list = [];
    var wMeta = woundTypeMap[woundType] || woundTypeMap.laceration;

    if (hasStatus(statuses, 'infected') && part.cellulitis) {
      list.push({
        code: part.cellulitis.code,
        zh: part.cellulitis.zh,
        en: part.cellulitis.en,
        tag: '感染併發症',
        tone: 'danger',
        note: '病歷請描述紅、腫、熱、痛範圍或擴散界線（建議用皮膚記號筆畫界追蹤）'
      });
    }
    if (hasStatus(statuses, 'abscess') && part.abscess) {
      list.push({
        code: part.abscess.code,
        zh: part.abscess.zh,
        en: part.abscess.en,
        tag: '局部膿瘍',
        tone: 'danger',
        note: '若同時合併周邊蜂窩性組織炎，指引允許同時編列 L02 + L03'
      });
    }
    if (hasStatus(statuses, 'postop_infection')) {
      var pSeventh = getEncounterSeventhChar(encounterId);
      list.push({
        code: 'T81.41X' + pSeventh,
        zh: '處置後表淺切口手術部位感染',
        en: 'Infection following a procedure, superficial incisional surgical site',
        tag: '術後感染',
        tone: 'warn',
        note: '若涉及深部組織或筋膜，請確認改用 T81.42X 或 T81.49X'
      });
    }
    if (hasStatus(statuses, 'foreign_body') && wMeta.supportsFB) {
      list.push({
        code: 'Z18.89',
        zh: '其他特定異物殘留（若未當場完全取出時加註）',
        en: 'Other specified retained foreign body fragments',
        tag: '異物參考',
        tone: 'info',
        note: '若異物已於本次清創完全取出，主碼標示 with foreign body 即可，免加 Z18.89'
      });
    }
    if (encounterId === 'D_dressing') {
      list.push({
        code: 'Z48.01',
        zh: '手術／縫合傷口敷料更換（參考副診斷）',
        en: 'Encounter for change or removal of surgical wound dressing',
        tag: '複診換藥',
        tone: 'info',
        note: '外傷複診主診斷請使用第 7 碼 D，必要時搭配 Z48.01'
      });
    } else if (encounterId === 'D_suture') {
      list.push({
        code: 'Z48.02',
        zh: '手術／縫合傷口拆線（參考副診斷）',
        en: 'Encounter for removal of sutures',
        tag: '複診拆線',
        tone: 'info',
        note: '外傷拆線主診斷請使用第 7 碼 D，必要時搭配 Z48.02'
      });
    }
    if (hasStatus(statuses, 'tetanus')) {
      list.push({
        code: 'Z23',
        zh: '免疫接種就診（破傷風類毒素 TT / 免疫球蛋白 TIG）',
        en: 'Encounter for immunization',
        tag: '破傷風評估',
        tone: 'info',
        note: '請另開健保藥品碼（如破傷風類毒素 TT；高風險髒污傷口且疫苗史不明者評估 TIG）'
      });
    }

    return list;
  }

  function pickLengthCode(group, cm) {
    var len = parseFloat(cm);
    if (isNaN(len) || len <= 0) len = 3;
    if (group === 'facial_deep') {
      if (len < 5) return nhiCodes['48033C'];
      if (len <= 10) return nhiCodes['48034C'];
      return nhiCodes['48035C'];
    }
    if (group === 'facial_sup') {
      if (len < 5) return nhiCodes['48022C'];
      if (len <= 10) return nhiCodes['48023C'];
      return nhiCodes['48024C'];
    }
    if (group === 'deep') {
      if (len <= 5) return nhiCodes['48004C'];
      if (len <= 10) return nhiCodes['48005C'];
      return nhiCodes['48006C'];
    }
    if (group === 'dressing') {
      if (len < 10) return nhiCodes['48011C'];
      if (len <= 20) return nhiCodes['48012C'];
      return nhiCodes['48013C'];
    }
    if (group === 'suture') {
      return len < 10 ? nhiCodes['48025C'] : nhiCodes['48026C'];
    }
    // superficial wound treatment
    if (len < 5) return nhiCodes['48001C'];
    if (len <= 10) return nhiCodes['48002C'];
    return nhiCodes['48003C'];
  }

  function getProcedureGroup(part, woundType, encounterId, depth) {
    var wMeta = woundTypeMap[woundType] || woundTypeMap.laceration;
    if (encounterId === 'S') return 'sequela';
    if (encounterId === 'D_suture') return 'suture';
    if (encounterId === 'D_dressing') return 'dressing';
    if (wMeta.isBurn) return 'burn';
    if (woundType === 'contusion') return 'none';
    if (woundType === 'abrasion') return 'abrasion';
    if (part.isFace) return depth === 'deep' ? 'facial_deep' : 'facial_sup';
    return depth === 'deep' ? 'deep' : 'sup';
  }

  function computeNhiSuggestions(config) {
    var part = config.part;
    var woundType = config.woundType || 'laceration';
    var encounterId = config.encounter || 'A';
    var depth = config.depth || 'superficial';
    var lengthCm = parseFloat(config.lengthCm);
    if (isNaN(lengthCm) || lengthCm < 0) lengthCm = 3;
    var burnBsa = config.burnBsa || 'lt11';
    var statuses = config.statuses || [];

    var wMeta = woundTypeMap[woundType] || woundTypeMap.laceration;
    var group = getProcedureGroup(part, woundType, encounterId, depth);

    var primaryCodes = [];
    var secondaryCodes = [];
    var alerts = [];
    var clinicalChecklist = [];

    if (group === 'sequela') {
      alerts.push({ level: 'info', text: '後遺症階段 (S) 視當下實際執行的疤痕修整、清創或換藥處置申報。' });
    } else if (group === 'suture') {
      primaryCodes.push(pickLengthCode('suture', lengthCm));
      alerts.push({ level: 'warn', text: '拆線屬複診照護，ICD-10 主診斷請確認第 7 碼為 D，不可重複申報 48001C–48003C。' });
    } else if (group === 'dressing') {
      primaryCodes.push(pickLengthCode('dressing', lengthCm));
      alerts.push({ level: 'warn', text: '複診換藥請申報 48011C–48013C，嚴禁重複申報初診創傷處理碼（48001C–48003C）。' });
    } else if (group === 'burn') {
      var burnCode = burnBsa === '36_50' ? nhiCodes['48016C'] : (burnBsa === '11_35' ? nhiCodes['48015C'] : nhiCodes['48014C']);
      primaryCodes.push(burnCode);
      if (burnBsa === 'lt11') {
        secondaryCodes.push(pickLengthCode('dressing', Math.max(lengthCm, 5)));
        alerts.push({ level: 'warn', text: '小範圍一度／淺二度燒燙傷若未達皮面創傷處理強度（>25 cm² / 0.5% TBSA 或未附照片），審查可能核減為一般換藥（48011C–48013C）。' });
      }
      if (burnBsa === '36_50' || woundType === 'burn3') {
        alerts.push({ level: 'danger', text: '三度燒燙傷或大面積燒傷（尤其涉及臉部、手足、會陰或關節）建議評估轉診燒傷中心，並記錄 TBSA 百分比與水泡清創情形。' });
      }
      alerts.push({ level: 'warn', text: '申報 48014C–48016C 建議檢附傷口彩色照片及範圍標示，並詳載燒傷深度（一度／二度／三度）與百分比。' });
      clinicalChecklist.push('記錄致傷源（熱水/蒸氣/明火/化學）、急救沖洗時間、TBSA % 與有無吸入性嗆傷徵象');
    } else if (group === 'none') {
      alerts.push({ level: 'warn', text: '單純閉鎖性挫傷（皮膚完整無破損）原則上不申報創傷處置碼或換藥碼，避免健保核刪。' });
      if (part.hasNail) {
        clinicalChecklist.push('檢查有無甲下血腫（subungual hematoma），若超過甲面 25–50% 且劇痛可評估放血減壓並排除末節指骨骨折');
      }
      clinicalChecklist.push('評估患處壓痛點、關節活動度（ROM）與遠端神經血管狀態（NV intact），必要時安排 X 光');
    } else if (group === 'abrasion') {
      primaryCodes.push(pickLengthCode('dressing', lengthCm));
      secondaryCodes.push(pickLengthCode('sup', lengthCm));
      alerts.push({ level: 'info', text: '單純表淺擦傷一般建議報 48011C–48013C（換藥）；若有明顯髒污需局部麻醉、刷洗除沙或擴創清創，則於病歷詳載後可評估改報 48001C–48003C。' });
      clinicalChecklist.push('病歷詳載是否有嵌入式沙礫/異物並記錄清創洗淨過程');
    } else if (group === 'facial_deep') {
      primaryCodes.push(pickLengthCode('facial_deep', lengthCm));
      alerts.push({ level: 'danger', text: '申報深部複雜臉部創傷處理（48033C–48035C）務必檢附處置前後彩色照片、病歷繪圖及手術紀錄（明載層次達肌膜／肌肉層），否則極易核刪！' });
      clinicalChecklist.push('確認並記錄臉部神經（CN VII 分支）、腮腺導管、淚管或唇紅緣（vermilion border）是否受累');
    } else if (group === 'facial_sup') {
      primaryCodes.push(pickLengthCode('facial_sup', lengthCm));
      alerts.push({ level: 'danger', text: '申報臉部創傷處理（48022C–48024C）依審查規範須檢附彩色照片備查，並在病歷繪圖註明位置、長度與縫合針數／層次。' });
      clinicalChecklist.push('記錄傷口長度（cm）、美容縫線材質／針數與預計拆線天數（臉部多為 5–7 天）');
    } else if (group === 'deep') {
      primaryCodes.push(pickLengthCode('deep', lengthCm));
      alerts.push({ level: 'danger', text: '申報深部複雜創傷處理（48004C–48006C）必須明載傷口「深及肌肉、神經、肌腱或骨膜」，並檢附處置前後彩色照片及病歷繪圖。' });
      clinicalChecklist.push('詳記遠端感覺、運動功能、肌腱連續性（ROM/FDS/FDP）與毛細血管回填時間（CRT）');
    } else {
      primaryCodes.push(pickLengthCode('sup', lengthCm));
      alerts.push({ level: 'info', text: '創傷處置碼已內含清潔、局部麻醉、縫合、結紮與擴創，不得另行拆分申報。同一身體區域有多處傷口時須合併計算長度。' });
      clinicalChecklist.push('病歷記載傷口位置、長度（cm）、深度、污染程度與縫合方式／針數');
    }

    // 膿瘍 I&D 附加碼
    if (hasStatus(statuses, 'abscess')) {
      secondaryCodes.push(nhiCodes['48007C']);
      alerts.push({ level: 'warn', text: '合併化膿／膿瘍若執行切開引流（I&D），可評估加報 48007C（小膿瘍切開，194 點／個，上限 5 個）；病歷須載明膿液排出量與引流處置。' });
    }

    // 咬傷特別提醒
    if (woundType === 'bite') {
      alerts.push({ level: 'warn', text: '急診咬傷提醒：評估狂犬病風險（野生動物／流浪犬貓）、高風險咬傷（手部／臉部／穿刺／人咬）避免直接一期縫合，並評估預防性抗生素（如 Amoxicillin-Clavulanate）。' });
      clinicalChecklist.push('記錄咬傷來源（犬/貓/人/其他）、距受傷時間、疫苗史與是否進行延遲縫合');
    }

    // 異物 / 指甲 / 穿刺
    if (hasStatus(statuses, 'foreign_body') && wMeta.supportsFB) {
      clinicalChecklist.push('異物傷建議記錄異物材質（玻璃/金屬/木屑）並視需要安排 X 光或超音波排除殘留');
    }
    if (hasStatus(statuses, 'nail_damage') && part.hasNail) {
      clinicalChecklist.push('甲床受損請評估是否需拔除／回植指甲以修補甲床，並排除開放性末節指／趾骨骨折（open tuft fracture）');
    }
    if (hasStatus(statuses, 'infected')) {
      clinicalChecklist.push('感染傷口請記錄體溫、紅腫範圍、是否有波動感（fluctuance）或淋巴管炎／全身性敗血症徵象（qSOFA）');
    }
    if (hasStatus(statuses, 'tetanus')) {
      clinicalChecklist.push('確認前次破傷風疫苗施打時間：清潔小傷 >10 年追加 TT；髒污／穿刺／咬傷 >5 年追加 TT，未曾完整接種者評估 TIG');
    }

    return {
      group: group,
      primaryCodes: primaryCodes,
      secondaryCodes: secondaryCodes,
      alerts: alerts,
      clinicalChecklist: clinicalChecklist
    };
  }

  /*
   * 多處傷口「全身七區」併計演算
   */
  function aggregateMultiWounds(items) {
    var regionBuckets = {};
    var icdMap = {};
    var assocMap = {};
    var extraNhiMap = {};

    items.forEach(function (item) {
      var rId = item.part.nhiRegion;
      if (!regionBuckets[rId]) {
        regionBuckets[rId] = {
          region: global.TRAUMA_DATA.nhiRegions[rId],
          items: [],
          totalLength: 0,
          hasDeep: false,
          hasFace: false,
          hasBurn: false,
          hasSuture: false,
          hasDressing: false,
          maxBurnBsa: null,
          burnItems: [],
          woundItems: []
        };
      }
      var bucket = regionBuckets[rId];
      bucket.items.push(item);

      // 主碼去重
      if (!icdMap[item.primaryIcd.code]) {
        icdMap[item.primaryIcd.code] = item.primaryIcd;
      }
      // 關聯碼去重
      item.associatedCodes.forEach(function (ac) {
        if (!assocMap[ac.code]) assocMap[ac.code] = ac;
      });
      // 額外處置碼（如 48007C）
      item.nhi.secondaryCodes.forEach(function (sc) {
        if (sc.code === '48007C') extraNhiMap[sc.code] = sc;
      });

      var grp = item.nhi.group;
      if (grp === 'burn') {
        bucket.hasBurn = true;
        bucket.burnItems.push(item);
        var rank = { lt11: 1, '11_35': 2, '36_50': 3 };
        if (!bucket.maxBurnBsa || rank[item.burnBsa] > rank[bucket.maxBurnBsa]) {
          bucket.maxBurnBsa = item.burnBsa;
        }
      } else if (grp === 'sup' || grp === 'deep' || grp === 'facial_sup' || grp === 'facial_deep') {
        bucket.woundItems.push(item);
        bucket.totalLength += parseFloat(item.lengthCm) || 0;
        if (grp === 'deep' || grp === 'facial_deep') bucket.hasDeep = true;
        if (grp === 'facial_sup' || grp === 'facial_deep') bucket.hasFace = true;
      } else if (grp === 'suture') {
        bucket.hasSuture = true;
        bucket.totalLength += parseFloat(item.lengthCm) || 0;
      } else if (grp === 'dressing' || grp === 'abrasion') {
        bucket.hasDressing = true;
        bucket.totalLength += parseFloat(item.lengthCm) || 0;
      }
    });

    var regionSummaries = [];
    var combinedProcedures = [];

    Object.keys(regionBuckets).forEach(function (rId) {
      var b = regionBuckets[rId];
      var roundedLen = Math.round(b.totalLength * 10) / 10;
      var recs = [];
      var mergedWarning = false;

      if (b.woundItems.length > 0) {
        var grp = b.hasFace ? (b.hasDeep ? 'facial_deep' : 'facial_sup') : (b.hasDeep ? 'deep' : 'sup');
        var code = pickLengthCode(grp, roundedLen);
        recs.push(code);
        combinedProcedures.push(code);
        if (b.woundItems.length > 1) mergedWarning = true;
      } else if (b.hasSuture) {
        var sCode = pickLengthCode('suture', roundedLen);
        recs.push(sCode);
        combinedProcedures.push(sCode);
        if (b.items.length > 1) mergedWarning = true;
      } else if (b.hasDressing) {
        var dCode = pickLengthCode('dressing', roundedLen);
        recs.push(dCode);
        combinedProcedures.push(dCode);
        if (b.items.length > 1) mergedWarning = true;
      }

      if (b.hasBurn) {
        var bCode = b.maxBurnBsa === '36_50' ? nhiCodes['48016C'] : (b.maxBurnBsa === '11_35' ? nhiCodes['48015C'] : nhiCodes['48014C']);
        recs.push(bCode);
        combinedProcedures.push(bCode);
      }

      regionSummaries.push({
        region: b.region,
        items: b.items,
        totalLength: roundedLen,
        recommendedCodes: recs,
        mergedWarning: mergedWarning,
        hasWoundMerge: b.woundItems.length > 1
      });
    });

    Object.keys(extraNhiMap).forEach(function (k) {
      combinedProcedures.push(extraNhiMap[k]);
    });

    // 產生 EMR 可直接複製摘要
    var lines = ['【外傷診斷與健保處置摘要】'];
    lines.push('主診斷 ICD-10-CM：');
    Object.keys(icdMap).forEach(function (c) {
      lines.push('  - ' + c + ' ' + icdMap[c].zh);
    });
    var assocKeys = Object.keys(assocMap);
    if (assocKeys.length > 0) {
      lines.push('關聯／附加診斷碼：');
      assocKeys.forEach(function (c) {
        lines.push('  - ' + c + ' ' + assocMap[c].zh);
      });
    }
    lines.push('傷口明細（健保七區併計）：');
    regionSummaries.forEach(function (rs) {
      var partNames = rs.items.map(function (it) {
        var w = woundTypeMap[it.woundType];
        var detail = w.isBurn ? it.burnBsaLabel : (it.lengthCm + ' cm');
        return it.part.name + ' ' + w.name + ' (' + detail + ')';
      }).join('、');
      var recText = rs.recommendedCodes.length ? rs.recommendedCodes.map(function (r) { return r.code; }).join(' + ') : '不建議申報創傷碼';
      lines.push('  - [' + rs.region.name + '] ' + partNames + (rs.totalLength > 0 ? '，合計 ' + rs.totalLength + ' cm' : '') + ' → 建議 ' + recText);
    });
    if (combinedProcedures.length > 0) {
      lines.push('彙整建議處置碼：' + combinedProcedures.map(function (p) { return p.code; }).join('、'));
    }

    return {
      regionSummaries: regionSummaries,
      primaryIcds: Object.keys(icdMap).map(function (c) { return icdMap[c]; }),
      associatedCodes: assocKeys.map(function (c) { return assocMap[c]; }),
      combinedProcedures: combinedProcedures,
      emrSummary: lines.join('\n')
    };
  }

  global.TRAUMA_DATA = global.TRAUMA_DATA || {};
  global.TRAUMA_DATA.woundTypes = woundTypes;
  global.TRAUMA_DATA.woundTypeMap = woundTypeMap;
  global.TRAUMA_DATA.encounterOptions = encounterOptions;
  global.TRAUMA_DATA.woundStatuses = woundStatuses;
  global.TRAUMA_DATA.nhiCodes = nhiCodes;
  global.TRAUMA_DATA.resolvePrimaryIcd = resolvePrimaryIcd;
  global.TRAUMA_DATA.resolveAssociatedCodes = resolveAssociatedCodes;
  global.TRAUMA_DATA.computeNhiSuggestions = computeNhiSuggestions;
  global.TRAUMA_DATA.aggregateMultiWounds = aggregateMultiWounds;
})(window);
