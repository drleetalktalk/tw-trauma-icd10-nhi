/*
 * 台灣健保外傷申報標準與處置碼建議規則引擎 (v2)
 * ------------------------------------------------------------
 * 資料核對來源：
 *  - 衛生福利部中央健康保險署「支付標準查詢」(info.nhi.gov.tw)
 *    （核對日期：2026-12-25／民國 115/12/25）
 * 說明：
 *  - 5 項處置碼（48009C、48011C–48013C、48025C）將於 116/01/01（2027-01-01）調升 +50 點，
 *    系統會依系統日期自動切換顯示現行與調整後點數。
 *  - 48015B／48016B 屬醫院表（B 表），基層診所不可直接申報；實際給付以健保署最新公告為準。
 *  - 支援：表淺／深部／臉部創傷、燒燙傷、異物取出（皮膚／眼角膜／結膜／耳／鼻）、
 *    骨折（閉鎖 A / 開放 B）、扭傷拉傷、拔指甲、膿瘍引流、多處傷口七區併計。
 */
(function (global) {
  'use strict';

  var woundCategories = [
    { id: 'wound', label: '表淺與傷口' },
    { id: 'ortho', label: '骨折／扭傷／異物' },
    { id: 'burn', label: '燒燙傷' }
  ];

  var woundTypes = [
    { id: 'abrasion', category: 'wound', name: '擦傷', en: 'Abrasion', isOpen: false, isBurn: false, supportsDepth: false, supportsFB: false, icon: '🩹' },
    { id: 'contusion', category: 'wound', name: '挫傷／瘀傷', en: 'Contusion', isOpen: false, isBurn: false, supportsDepth: false, supportsFB: false, icon: '🟣' },
    { id: 'laceration', category: 'wound', name: '撕裂傷', en: 'Laceration', isOpen: true, isBurn: false, supportsDepth: true, supportsFB: true, icon: '✂️' },
    { id: 'puncture', category: 'wound', name: '穿刺傷', en: 'Puncture wound', isOpen: true, isBurn: false, supportsDepth: true, supportsFB: true, icon: '📌' },
    { id: 'bite', category: 'wound', name: '咬傷', en: 'Open bite', isOpen: true, isBurn: false, supportsDepth: true, supportsFB: false, icon: '🦷' },
    { id: 'foreign_body_removal', category: 'ortho', name: '異物取出', en: 'Foreign body', isOpen: false, isBurn: false, supportsDepth: true, supportsFB: false, icon: '🔍' },
    { id: 'fracture', category: 'ortho', name: '骨折', en: 'Fracture', isOpen: false, isBurn: false, supportsDepth: false, supportsFB: false, icon: '🦴' },
    { id: 'sprain', category: 'ortho', name: '扭傷／拉傷', en: 'Sprain / Strain', isOpen: false, isBurn: false, supportsDepth: false, supportsFB: false, icon: '🦶' },
    { id: 'burn1', category: 'burn', name: '一度燒燙傷', en: '1st-degree burn', isOpen: false, isBurn: true, supportsDepth: false, supportsFB: false, icon: '🔥' },
    { id: 'burn2', category: 'burn', name: '二度燒燙傷', en: '2nd-degree burn', isOpen: false, isBurn: true, supportsDepth: false, supportsFB: false, icon: '🔥' },
    { id: 'burn3', category: 'burn', name: '三度燒燙傷', en: '3rd-degree burn', isOpen: false, isBurn: true, supportsDepth: false, supportsFB: false, icon: '🔥' }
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
    { id: 'infected', label: '合併感染／紅腫熱痛', badge: 'Cellulitis', hint: '帶出對應部位 L03.xxx ＋ 抗生素建議' },
    { id: 'abscess', label: '合併化膿／局部膿瘍', badge: 'Abscess', hint: '帶出 L02.xxx ＋ 48007C／48008C' },
    { id: 'foreign_body', label: '傷口內有異物', badge: 'Foreign Body', hint: '主碼切換 with foreign body ＋ Z18.89' },
    { id: 'nail_damage', label: '指甲／甲床受損', badge: 'Nail Damage', hint: '指／趾切換甲床碼 ＋ 56006C 拔甲參考', digitOnly: true },
    { id: 'postop_infection', label: '術後／處置後感染', badge: 'T81.41XA', hint: '帶出表淺切口處置後感染碼' },
    { id: 'tetanus', label: '需追加破傷風疫苗', badge: 'TT / TIG', hint: '帶出 Z23 ＋ TT / TIG 健保藥品碼' }
  ];

  // 116/01/01 (2027-01-01) 起 48009C、48011C–48013C、48025C 調升 +50 點（依健保署 info.nhi.gov.tw 公告）
  var isRoc116OrLater = Date.now() >= Date.parse('2027-01-01T00:00:00+08:00');

  var nhiCodes = {
    // 創傷處理與換藥
    '48001C': { code: '48001C', name: '淺部創傷處理（傷口小於 5 公分）', points: '420 點', desc: '含縫合、結紮、擴創處理（限初診）；除病歷註明日期、部位及大小，應檢附繪圖或處置前後彩色照片備查' },
    '48002C': { code: '48002C', name: '淺部創傷處理（傷口 5–10 公分）', points: '562 點', desc: '含縫合、結紮、擴創處理（限初診）；除病歷註明日期、部位及大小，應檢附繪圖或處置前後彩色照片備查' },
    '48003C': { code: '48003C', name: '淺部創傷處理（傷口大於 10 公分）', points: '739 點', desc: '含縫合、結紮、擴創處理（限初診）；除病歷註明日期、部位及大小，應檢附繪圖或處置前後彩色照片備查' },
    '48004C': { code: '48004C', name: '深部複雜創傷處理（傷口 5 公分以下）', points: '2,419 點', desc: '深及肌肉、神經、肌腱、骨膜；含縫合、結紮、擴創，須檢附繪圖或處置前後彩色照片' },
    '48005C': { code: '48005C', name: '深部複雜創傷處理（傷口 5–10 公分）', points: '3,043 點', desc: '深及肌肉、神經、肌腱、骨膜；含縫合、結紮、擴創，須檢附繪圖或處置前後彩色照片' },
    '48006C': { code: '48006C', name: '深部複雜創傷處理（傷口 10 公分以上）', points: '4,792 點', desc: '深及肌肉、神經、肌腱、骨膜；含縫合、結紮、擴創，須檢附繪圖或處置前後彩色照片（會陰部擴創比照）' },
    '48007C': { code: '48007C', name: '小膿瘍切開（每顆，上限 5 個）', points: '194 點／個', desc: '局部膿瘍切開引流（I&D），超過 5 個以 5 個計算' },
    '48008C': { code: '48008C', name: '手術、創傷處置及換藥－填塞排膿', points: '244 點', desc: '傷口或膿瘍切開後進行紗條填塞與排膿照護' },
    '48009C': { code: '48009C', name: '手術、創傷處置及換藥－導管引流', points: isRoc116OrLater ? '157 點' : '107 點（116/1/1起 157 點）', desc: '置有引流管之傷口處置及換藥' },
    '48011C': { code: '48011C', name: '小換藥（小於 10 公分）', points: isRoc116OrLater ? '106 點（基層+40% 約 148 點）' : '56 點（基層+40% 約 78 點；116/1/1起 106 點）', desc: '含材料費；複診換藥或單純表淺傷口包紮換藥' },
    '48012C': { code: '48012C', name: '中換藥（10–20 公分）', points: isRoc116OrLater ? '126 點（基層+20% 約 151 點）' : '76 點（基層+20% 約 91 點；116/1/1起 126 點）', desc: '含材料費；複診換藥或中範圍表淺傷口包紮' },
    '48013C': { code: '48013C', name: '大換藥（大於 20 公分）', points: isRoc116OrLater ? '175 點' : '125 點（116/1/1起 175 點）', desc: '含材料費；複診換藥或大範圍傷口換藥' },
    '48014C': { code: '48014C', name: '皮面創傷處理（≦10 BSA，相當半肢）', points: '2,417 點', desc: '火、燙、電、凍、化學灼傷處理及換藥；含材料費，須註明部位日期' },
    '48015B': { code: '48015B', name: '皮面創傷處理（11–35 BSA，相當一肢，限醫院 B 表）', points: '10,319 點（限醫院申報）', desc: '115/9/1起調升；含材料費，提升兒童加成項目。基層診所不可申報 B 表，請評估轉診醫院' },
    '48016B': { code: '48016B', name: '皮面創傷處理（36–50 BSA，相當二肢，限醫院 B 表）', points: '24,916 點（限醫院申報）', desc: '115/9/1起調升；大面積燒燙傷限醫院 B 表申報，請評估轉診燒傷中心' },
    '48022C': { code: '48022C', name: '臉部創傷處理（小於 5 公分）', points: '1,566 點', desc: '縫合包含皮膚及皮下層（含縫合、結紮、擴創）' },
    '48023C': { code: '48023C', name: '臉部創傷處理（5–10 公分）', points: '2,515 點', desc: '縫合包含皮膚及皮下層（含縫合、結紮、擴創）' },
    '48024C': { code: '48024C', name: '臉部創傷處理（超過 10 公分）', points: '3,249 點', desc: '縫合包含皮膚及皮下層（含縫合、結紮、擴創）' },
    '48025C': { code: '48025C', name: '拆線（傷口小於 10 公分）', points: isRoc116OrLater ? '147 點' : '97 點（116/1/1起 147 點）', desc: '門診／診所常規傷口拆線（次）' },
    '48026C': { code: '48026C', name: '拆線（傷口 10 公分以上）', points: '303 點', desc: '門診／診所大傷口拆線（次）' },
    '48033C': { code: '48033C', name: '深部複雜臉部創傷處理（小於 5 公分）', points: '2,445 點', desc: '縫合含皮膚、皮下、肌膜及肌肉層；須附照片與手術紀錄' },
    '48034C': { code: '48034C', name: '深部複雜臉部創傷處理（5–10 公分）', points: '3,534 點', desc: '縫合含皮膚、皮下、肌膜及肌肉層；須附照片與手術紀錄' },
    '48035C': { code: '48035C', name: '深部複雜臉部創傷處理（超過 10 公分）', points: '4,101 點', desc: '縫合含皮膚、皮下、肌膜及肌肉層；須附照片與手術紀錄' },

    // 異物取出（眼／耳鼻喉／深部組織）
    '53025C': { code: '53025C', name: '結膜表面異物除去術', points: '170 點', desc: '翻轉眼瞼取出結膜囊表面異物（棉棒／沖洗／鑷子）' },
    '53010C': { code: '53010C', name: '角膜異物除去術－單純', points: '230 點', desc: '淺層角膜異物取出（去除偽膜比照申報）' },
    '53011C': { code: '53011C', name: '角膜異物除去術－複雜', points: '490 點', desc: '嵌入性鐵屑／鏽環或需裂隙燈細針處理之角膜異物' },
    '54003C': { code: '54003C', name: '簡易異物取出（ENT）', points: '585 點', desc: '門診耳道／鼻腔簡易異物夾取或沖洗移除' },
    '54004C': { code: '54004C', name: '複雜異物取出（喉／下咽／困難鼻腔）', points: '1,654 點', desc: '困難取出或深部耳鼻喉異物（請詳載處置過程）' },
    '62009C': { code: '62009C', name: '肌肉或深部組織腫瘤切除術及異物取出術', points: '2,290 點', desc: '深及皮下深層／肌肉內異物切開取出（建議附 X 光或超音波紀錄）' },

    // 拔指甲
    '56006C': { code: '56006C', name: '拔指甲，每指（趾）', points: '295 點', desc: '嚴重甲床損傷／撕脫／感染甲溝炎之拔除處置' },
    '56007C': { code: '56007C', name: '拔指甲－每增一指（趾）', points: '147 點', desc: '同次就診額外增加之拔指甲處置' },
    '56025C': { code: '56025C', name: '趾甲部分摘除併母組織切除術', points: '987 點', desc: '反覆嵌甲／甲母組織化學燒灼或切除' },

    // 石膏副木與石膏固定
    '95013C': { code: '95013C', name: '石膏副木固定－指、趾（踝比照）', points: '345 點', desc: '急性期腫脹優先選用副木；踝部副木依規定比照申報' },
    '95014C': { code: '95014C', name: '石膏副木固定－短臂', points: '775 點', desc: '適用於前臂遠端、腕骨、掌骨骨折或嚴重扭傷' },
    '95015C': { code: '95015C', name: '石膏副木固定－長臂', points: '1,120 點', desc: '適用於肱骨遠端、肘部或前臂不穩定損傷' },
    '95016C': { code: '95016C', name: '石膏副木固定－短腿', points: '948 點', desc: '適用於外踝骨折、蹠骨骨折或中重度踝扭傷' },
    '95017C': { code: '95017C', name: '石膏副木固定－長腿', points: '1,378 點', desc: '適用於膝部、脛腓骨或股骨暫時固定（轉診前）' },
    '95001C': { code: '95001C', name: '石膏固定－手、腕、踝、足（指趾比照）', points: '517 點', desc: '環狀石膏固定（急性腫脹期小心腔室症候群）' },
    '95002C': { code: '95002C', name: '石膏固定－短臂', points: '861 點', desc: '環狀短臂石膏固定' },
    '95003C': { code: '95003C', name: '石膏固定－長臂', points: '1,223 點', desc: '環狀長臂石膏固定' },
    '95004C': { code: '95004C', name: '石膏固定－短腿', points: '1,120 點', desc: '環狀短腿石膏固定' },
    '95005C': { code: '95005C', name: '石膏固定－長腿', points: '1,809 點', desc: '環狀長腿石膏固定' },

    // 骨折徒手復位
    '64041C': { code: '64041C', name: '大腿骨骨折徒手復位術', points: '3,250 點', desc: '閉鎖性復位；申報須檢附復位前後 X 光片' },
    '64042C': { code: '64042C', name: '脊椎骨、盆骨骨折徒手復位術', points: '3,857 點', desc: '脊椎／骨盆相關骨折急診評估優先安排影像與轉診' },
    '64043C': { code: '64043C', name: '下腿骨、上臂骨骨折徒手復位術', points: '2,928 點', desc: '脛骨／肱骨骨折徒手復位，須附復位前後 X 光片' },
    '64044C': { code: '64044C', name: '前臂骨骨折徒手復位術', points: '2,845 點', desc: '橈骨／尺骨骨折（如 Colles fracture）徒手復位' },
    '64045C': { code: '64045C', name: '腕骨骨折徒手復位術', points: '2,474 點', desc: '須附復位前後 X 光片' },
    '64046C': { code: '64046C', name: '踝骨骨折徒手復位術', points: '2,262 點', desc: '須附復位前後 X 光片與遠端神經血管紀錄' },
    '64047C': { code: '64047C', name: '掌骨骨折徒手復位術', points: '1,800 點', desc: '申報時應檢附 X 光片（如 Boxer fracture）' },
    '64048C': { code: '64048C', name: '蹠骨骨折徒手復位術', points: '1,206 點', desc: '須檢附 X 光片' },
    '64049C': { code: '64049C', name: '指、趾骨骨折徒手復位術', points: '1,740 點', desc: '申報時應檢附 X 光片' },

    // 關節脫位徒手復位
    '64073C': { code: '64073C', name: '股關節脫位徒手復位術', points: '2,401 點', desc: '建議急診鎮靜麻醉下執行並附復位前後 X 光片' },
    '64074C': { code: '64074C', name: '肩關節脫位徒手復位術', points: '1,540 點', desc: '復位前後務必記錄腋神經感覺與遠端脈搏' },
    '64075C': { code: '64075C', name: '肘關節脫位徒手復位術', points: '1,289 點', desc: '須檢查橈／正中／尺神經與肱動脈狀態' },
    '64076C': { code: '64076C', name: '膝關節脫位徒手復位術', points: '1,513 點', desc: '高度警戒膕動脈損傷（ABI / CTA 評估）' },
    '64077C': { code: '64077C', name: '腕關節脫位徒手復位術', points: '1,790 點', desc: '須排除月骨周圍脫位與正中神經壓迫' },
    '64078C': { code: '64078C', name: '踝關節脫位徒手復位術', points: '1,246 點', desc: '若皮膚緊繃發白應立即減壓復位' },
    '64079C': { code: '64079C', name: '指、趾關節脫位徒手復位術', points: '852 點', desc: '復位後檢查側副韌帶穩定度與旋轉畸形' }
  };

  // 急診／診所高頻一鍵情境範本
  var clinicalPresets = [
    {
      id: 'moto_abrasion', icon: '🏍️', label: '機車擦挫傷',
      apply: { partId: 'forearm_r', woundType: 'abrasion', encounter: 'A', depth: 'superficial', lengthCm: 6, statuses: [] }
    },
    {
      id: 'kitchen_cut', icon: '🔪', label: '廚房切傷手指',
      apply: { partId: 'index_r', woundType: 'laceration', encounter: 'A', depth: 'superficial', lengthCm: 2, statuses: [] }
    },
    {
      id: 'animal_bite', icon: '🐶', label: '動物咬傷',
      apply: { partId: 'hand_r', woundType: 'bite', encounter: 'A', depth: 'superficial', lengthCm: 3, statuses: ['tetanus'] }
    },
    {
      id: 'rusty_nail', icon: '🔩', label: '鐵釘穿刺傷',
      apply: { partId: 'foot_r', woundType: 'puncture', encounter: 'A', depth: 'superficial', lengthCm: 1, statuses: ['tetanus'] }
    },
    {
      id: 'ankle_sprain', icon: '🦶', label: '腳踝翻船扭傷',
      apply: { partId: 'ankle_r', woundType: 'sprain', encounter: 'A', orthoAction: 'observe', statuses: [] }
    },
    {
      id: 'wrist_fx', icon: '🦴', label: '跌倒撐地腕骨骨折',
      apply: { partId: 'wrist_r', woundType: 'fracture', encounter: 'A', fractureOpen: false, orthoAction: 'splint', statuses: [] }
    },
    {
      id: 'eye_fb', icon: '👁️', label: '角膜／結膜異物',
      apply: { partId: 'eyelid_r', woundType: 'foreign_body_removal', encounter: 'A', depth: 'superficial', fbEyeSub: 'cornea', statuses: [] }
    },
    {
      id: 'ear_fb', icon: '👂', label: '耳道異物',
      apply: { partId: 'ear_r', woundType: 'foreign_body_removal', encounter: 'A', depth: 'superficial', statuses: [] }
    }
  ];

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

  function resolvePrimaryIcd(part, woundType, encounterId, statuses, opts) {
    opts = opts || {};
    var wMeta = woundTypeMap[woundType] || woundTypeMap.laceration;
    var seventh = getEncounterSeventhChar(encounterId);
    var fractureOpen = !!opts.fractureOpen;
    var fbEyeSub = opts.fbEyeSub || 'cornea';

    // 扭傷：部分頭部非關節部位無代碼
    if (woundType === 'sprain' && !part.icd.sprain) {
      return {
        code: '不適用',
        base: '',
        seventh: seventh,
        notApplicable: true,
        variants: null,
        zh: part.name + '無常規關節扭傷代碼',
        en: 'No routine joint sprain code for this site (try Neck S13.4XXA)'
      };
    }

    // 骨折：支援閉鎖 A / 開放 B / 後續癒合 D / 後遺症 S
    if (woundType === 'fracture') {
      var fxBase = part.icd.fracture;
      var fx7 = seventh === 'A' ? (fractureOpen ? 'B' : 'A') : seventh;
      var fxLabel = fx7 === 'B' ? '開放性初期照護' : (fx7 === 'A' ? '閉鎖性初期照護' : (fx7 === 'D' ? '後續常規癒合' : '後遺症'));
      var boneZh = part.orthoProfile ? part.orthoProfile.boneZh : part.name;
      var boneEn = part.orthoProfile ? part.orthoProfile.boneEn : part.enName.toLowerCase();
      return {
        code: fxBase + fx7,
        base: fxBase,
        seventh: fx7,
        variants: {
          A: fxBase + 'A',
          B: fxBase + 'B',
          D: fxBase + 'D',
          S: fxBase + 'S'
        },
        variantLabels: {
          A: '閉鎖初診 A',
          B: '開放初診 B',
          D: '後續癒合 D',
          S: '後遺症 S'
        },
        zh: boneZh + '骨折（' + fxLabel + '）',
        en: 'Fracture of ' + boneEn + ', ' + (fx7 === 'B' ? 'initial encounter for open fracture' : (fx7 === 'A' ? 'initial encounter for closed fracture' : (fx7 === 'D' ? 'subsequent encounter for routine healing' : 'sequela')))
      };
    }

    // 異物取出
    if (woundType === 'foreign_body_removal') {
      var fbBase = part.icd.fb;
      var fbZh = part.name + '表淺異物傷';
      var fbEn = 'Superficial foreign body of ' + part.enName.toLowerCase();
      if (part.fbMode === 'eye') {
        if (fbEyeSub === 'conj') {
          fbBase = part.icd.fb_conj;
          fbZh = (part.side === 'right' ? '右眼' : '左眼') + '結膜囊異物';
          fbEn = 'Foreign body in ' + (part.side === 'right' ? 'right' : 'left') + ' conjunctival sac';
        } else if (fbEyeSub === 'skin') {
          fbBase = part.icd.fb_skin;
          fbZh = part.name + '皮膚表淺異物';
          fbEn = 'Superficial foreign body of ' + part.enName.toLowerCase();
        } else {
          fbBase = part.icd.fb;
          fbZh = (part.side === 'right' ? '右眼' : '左眼') + '角膜異物';
          fbEn = 'Foreign body in ' + (part.side === 'right' ? 'right' : 'left') + ' cornea';
        }
      } else if (part.fbMode === 'ear') {
        fbZh = (part.side === 'right' ? '右' : '左') + '外耳道異物';
        fbEn = 'Foreign body in ' + (part.side === 'right' ? 'right' : 'left') + ' ear';
      } else if (part.fbMode === 'nose') {
        fbZh = '鼻腔異物';
        fbEn = 'Foreign body in nostril';
      }
      var phaseTextFb = seventh === 'A' ? '初期照護' : (seventh === 'D' ? '後續照護' : '後遺症');
      return {
        code: fbBase + seventh,
        base: fbBase,
        seventh: seventh,
        variants: { A: fbBase + 'A', D: fbBase + 'D', S: fbBase + 'S' },
        zh: fbZh + '（' + phaseTextFb + '）',
        en: fbEn + ', ' + (seventh === 'A' ? 'initial encounter' : (seventh === 'D' ? 'subsequent encounter' : 'sequela'))
      };
    }

    // 扭傷／拉傷
    if (woundType === 'sprain') {
      var spBase = part.icd.sprain;
      var phaseTextSp = seventh === 'A' ? '初期照護' : (seventh === 'D' ? '後續照護' : '後遺症');
      return {
        code: spBase + seventh,
        base: spBase,
        seventh: seventh,
        variants: { A: spBase + 'A', D: spBase + 'D', S: spBase + 'S' },
        zh: part.name + '扭傷／肌肉肌腱拉傷（' + phaseTextSp + '）',
        en: 'Sprain/strain of ' + part.enName.toLowerCase() + ', ' + (seventh === 'A' ? 'initial encounter' : (seventh === 'D' ? 'subsequent encounter' : 'sequela'))
      };
    }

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
      variants: { A: base + 'A', D: base + 'D', S: base + 'S' },
      zh: part.name + detailZh + '（' + phaseText + '）',
      en: detailEn + ' of ' + part.enName.toLowerCase() + ', ' + (seventh === 'A' ? 'initial encounter' : (seventh === 'D' ? 'subsequent encounter' : 'sequela'))
    };
  }

  function resolveAssociatedCodes(part, woundType, encounterId, statuses) {
    var list = [];
    var wMeta = woundTypeMap[woundType] || woundTypeMap.laceration;

    if (hasStatus(statuses, 'infected') && part.cellulitis) {
      list.push({
        code: part.cellulitis.code, zh: part.cellulitis.zh, en: part.cellulitis.en,
        tag: '感染併發症', tone: 'danger',
        note: '病歷請描述紅、腫、熱、痛範圍或擴散界線（建議用記號筆畫界追蹤）'
      });
    }
    if (hasStatus(statuses, 'abscess') && part.abscess) {
      list.push({
        code: part.abscess.code, zh: part.abscess.zh, en: part.abscess.en,
        tag: '局部膿瘍', tone: 'danger',
        note: '若同時合併周邊蜂窩性組織炎，指引允許同時編列 L02 + L03'
      });
    }
    if (hasStatus(statuses, 'postop_infection')) {
      var pSeventh = getEncounterSeventhChar(encounterId);
      list.push({
        code: 'T81.41X' + pSeventh, zh: '處置後表淺切口手術部位感染',
        en: 'Infection following a procedure, superficial incisional surgical site',
        tag: '術後感染', tone: 'warn',
        note: '若涉及深部組織或筋膜，請確認改用 T81.42X 或 T81.49X'
      });
    }
    if (hasStatus(statuses, 'foreign_body') && wMeta.supportsFB) {
      list.push({
        code: 'Z18.89', zh: '其他特定異物殘留（未當場完全取出時加註）',
        en: 'Other specified retained foreign body fragments',
        tag: '異物參考', tone: 'info',
        note: '若異物已於本次清創完全取出，主碼標示 with foreign body 即可，免加 Z18.89'
      });
    }
    if (encounterId === 'D_dressing') {
      list.push({
        code: 'Z48.01', zh: '手術／縫合傷口敷料更換（參考副診斷）',
        en: 'Encounter for change or removal of surgical wound dressing',
        tag: '複診換藥', tone: 'info',
        note: '外傷複診主診斷請使用第 7 碼 D，必要時搭配 Z48.01'
      });
    } else if (encounterId === 'D_suture') {
      list.push({
        code: 'Z48.02', zh: '手術／縫合傷口拆線（參考副診斷）',
        en: 'Encounter for removal of sutures',
        tag: '複診拆線', tone: 'info',
        note: '外傷拆線主診斷請使用第 7 碼 D，必要時搭配 Z48.02'
      });
    }
    if (hasStatus(statuses, 'tetanus')) {
      list.push({
        code: 'Z23', zh: '免疫接種就診（破傷風類毒素 TT / 免疫球蛋白 TIG）',
        en: 'Encounter for immunization',
        tag: '破傷風評估', tone: 'info',
        note: '請另開健保藥品碼（見下方 D 區藥品碼：TT 限每次 0.5 mL）'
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
    if (len < 5) return nhiCodes['48001C'];
    if (len <= 10) return nhiCodes['48002C'];
    return nhiCodes['48003C'];
  }

  function getProcedureGroup(part, woundType, encounterId, depth) {
    var wMeta = woundTypeMap[woundType] || woundTypeMap.laceration;
    if (encounterId === 'S') return 'sequela';
    if (encounterId === 'D_suture') return 'suture';
    if (encounterId === 'D_dressing') return 'dressing';
    if (woundType === 'foreign_body_removal') return 'fb_removal';
    if (woundType === 'fracture') return 'fracture';
    if (woundType === 'sprain') return 'sprain';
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
    var fractureOpen = !!config.fractureOpen;
    var orthoAction = config.orthoAction || 'splint';
    var fbEyeSub = config.fbEyeSub || 'cornea';
    var statuses = config.statuses || [];

    var wMeta = woundTypeMap[woundType] || woundTypeMap.laceration;
    var group = getProcedureGroup(part, woundType, encounterId, depth);
    var ortho = part.orthoProfile || {};

    var primaryCodes = [];
    var secondaryCodes = [];
    var alerts = [];
    var clinicalChecklist = [];

    if (group === 'sequela') {
      alerts.push({ level: 'info', text: '後遺症階段 (S) 視當下實際執行的疤痕修整、復位、清創或換藥處置申報。' });
    } else if (group === 'suture') {
      primaryCodes.push(pickLengthCode('suture', lengthCm));
      alerts.push({ level: 'warn', text: '拆線屬複診照護，ICD-10 主診斷請確認第 7 碼為 D，不可重複申報 48001C–48003C。' });
    } else if (group === 'dressing') {
      primaryCodes.push(pickLengthCode('dressing', lengthCm));
      alerts.push({ level: 'warn', text: '複診換藥請申報 48011C–48013C，嚴禁重複申報初診創傷處理碼（48001C–48003C）。' });
    } else if (group === 'fb_removal') {
      if (part.fbMode === 'eye' && fbEyeSub === 'cornea') {
        primaryCodes.push(nhiCodes['53010C']);
        secondaryCodes.push(nhiCodes['53011C']);
        alerts.push({ level: 'info', text: '單純角膜異物移除申報 53010C；若屬嵌入性鐵屑／鏽環需裂隙燈細針處理則評估 53011C。' });
        clinicalChecklist.push('記錄雙眼視力（VA）、螢光染色結果（fluorescein）、是否有前房發炎或角膜穿孔徵象，並衛教眼科回診追蹤');
      } else if (part.fbMode === 'eye' && fbEyeSub === 'conj') {
        primaryCodes.push(nhiCodes['53025C']);
        clinicalChecklist.push('務必翻轉上下眼瞼檢查穹窿處有無殘留異物，並做螢光染色排除角膜擦傷');
      } else if (part.fbMode === 'ear') {
        primaryCodes.push(nhiCodes['54003C']);
        alerts.push({ level: 'warn', text: '若為活蟲進耳可先滴入礦物油／麻油窒息後再取出；切勿盲目強力沖洗以免耳膜破裂（電池異物屬急症）。' });
        clinicalChecklist.push('取出前後皆須以耳鏡確認耳道無損傷且鼓膜（TM）完整');
      } else if (part.fbMode === 'nose') {
        primaryCodes.push(nhiCodes['54003C']);
        secondaryCodes.push(nhiCodes['54004C']);
        alerts.push({ level: 'danger', text: '鈕扣電池鼻腔異物屬急症，須立即移除並排除鼻中膈穿孔壞死！' });
        clinicalChecklist.push('確認雙側鼻腔無遺漏異物，留意兒童有無單側惡臭膿涕（慢性異物）');
      } else if (depth === 'deep') {
        primaryCodes.push(nhiCodes['62009C']);
        alerts.push({ level: 'danger', text: '申報深部組織異物取出術（62009C，2,290 點）須詳載手術切開層次及異物材質大小，建議檢附 X 光／超音波與照片。' });
        clinicalChecklist.push('記錄術前定位（X 光／床邊超音波）、切口深度、取出異物數量／完整度與遠端神經血管狀態');
      } else {
        primaryCodes.push(pickLengthCode('sup', lengthCm));
        secondaryCodes.push(nhiCodes['48011C']);
        alerts.push({ level: 'info', text: '表淺異物若以清創／局麻切開取出可評估申報 48001C–48003C；單純鑷子夾除加換藥建議 48011C。' });
        clinicalChecklist.push('記錄異物材質（玻璃／金屬／木屑／魚刺），若無法確定完整取出請安排 X 光或超音波');
      }
    } else if (group === 'fracture') {
      if (part.fractureNote) {
        alerts.push({ level: 'info', text: '代碼細分提醒：' + part.fractureNote });
      }
      if (orthoAction === 'reduction' && ortho.reductionCode) {
        primaryCodes.push(nhiCodes[ortho.reductionCode]);
        if (ortho.splintCode) secondaryCodes.push(nhiCodes[ortho.splintCode]);
        if (ortho.castCode) secondaryCodes.push(nhiCodes[ortho.castCode]);
      } else if (orthoAction === 'cast' && ortho.castCode) {
        primaryCodes.push(nhiCodes[ortho.castCode]);
        if (ortho.splintCode) secondaryCodes.push(nhiCodes[ortho.splintCode]);
      } else if (orthoAction === 'splint' && ortho.splintCode) {
        primaryCodes.push(nhiCodes[ortho.splintCode]);
        if (ortho.reductionCode) secondaryCodes.push(nhiCodes[ortho.reductionCode]);
        if (ortho.castCode) secondaryCodes.push(nhiCodes[ortho.castCode]);
      } else {
        if (ortho.splintCode) secondaryCodes.push(nhiCodes[ortho.splintCode]);
        if (ortho.reductionCode) secondaryCodes.push(nhiCodes[ortho.reductionCode]);
        alerts.push({ level: 'info', text: '此處置選項採保守觀察／三角巾／肋骨固定，原則不申報石膏副木代碼；若實際施作固定請切換上方處置選項。' });
      }

      if (orthoAction === 'reduction' || ortho.reductionCode === '64047C' || ortho.reductionCode === '64049C') {
        alerts.push({ level: 'warn', text: '健保審查規定：徒手復位術（如 64047C 掌骨、64049C 指趾骨）務必檢附復位前後 X 光片備查；若後續接受切開手術固定，不得另報徒手整復費。' });
      }
      if (orthoAction === 'cast') {
        alerts.push({ level: 'warn', text: '急性骨折腫脹期打環狀石膏須高度警覺腔室症候群（5P 徵象）；重打石膏須詳載原因，部分情況需檢附照片。' });
      }
      if (fractureOpen) {
        alerts.push({ level: 'danger', text: '開放性骨折（第 7 碼 B）屬急診高風險：立即給予預防性抗生素（見下方 D 區）、確認破傷風疫苗史，覆蓋無菌濕敷料並安排急診骨科處置／轉診。' });
      }
      clinicalChecklist.push('完整記錄遠端神經血管狀態（NV intact：脈搏、CRT、感覺、運動）及皮膚完整性（排除開放性骨折）');
      clinicalChecklist.push('固定後再次確認石膏／副木鬆緊度並衛教 5P 警訊（劇痛、蒼白、麻木、無力、無脈）');
    } else if (group === 'sprain') {
      if (orthoAction === 'splint' && ortho.splintCode) {
        primaryCodes.push(nhiCodes[ortho.splintCode]);
        alerts.push({ level: 'info', text: '嚴重扭傷或疑似骨裂暫行副木固定時，請於病歷詳載關節腫脹壓痛、活動受限與固定理由。' });
      } else {
        if (ortho.splintCode) secondaryCodes.push(nhiCodes[ortho.splintCode]);
        alerts.push({ level: 'info', text: '一般輕中度扭傷採保守處置（RICE / PRICE、彈性繃帶／護具、消炎止痛）不另報石膏副木碼；若需副木固定可切換上方處置選項。' });
      }
      if (ortho.dislocationCode) {
        secondaryCodes.push(nhiCodes[ortho.dislocationCode]);
      }
      if (part.nhiRegion === 'lower_right' || part.nhiRegion === 'lower_left') {
        clinicalChecklist.push('下肢踝／足／膝扭傷請套用 Ottawa Ankle / Knee Rules 評估是否需照 X 光排除骨折');
      }
      clinicalChecklist.push('記錄壓痛位置、韌帶穩定度測試（如 anterior drawer）、能否負重（weight-bearing）與 NV intact');
    } else if (group === 'burn') {
      var burnCode = burnBsa === '36_50' ? nhiCodes['48016B'] : (burnBsa === '11_35' ? nhiCodes['48015B'] : nhiCodes['48014C']);
      primaryCodes.push(burnCode);
      if (burnBsa === 'lt11') {
        secondaryCodes.push(pickLengthCode('dressing', Math.max(lengthCm, 5)));
        alerts.push({ level: 'warn', text: '小範圍一度／淺二度燒燙傷若未達皮面創傷處理強度或未附照片，審查可能核減為一般換藥（48011C–48013C）。' });
      }
      if (burnBsa === '11_35' || burnBsa === '36_50') {
        alerts.push({ level: 'danger', text: '48015B / 48016B 屬醫院表（B 表），西醫基層診所不可直接申報，大面積燒燙傷請評估轉診醫院或燒傷中心。' });
      }
      if (burnBsa === '36_50' || woundType === 'burn3') {
        alerts.push({ level: 'danger', text: '三度燒燙傷或大面積燒傷（尤其涉及臉部、手足、會陰或關節）建議評估轉診燒傷中心，並記錄 TBSA %。' });
      }
      alerts.push({ level: 'warn', text: '申報 48014C（及醫院 48015B／48016B）須註明處置日期和部位，建議檢附彩色照片及燒傷深度／百分比。' });
      clinicalChecklist.push('記錄致傷源（熱水/蒸氣/明火/化學）、急救沖洗時間、TBSA % 與有無吸入性嗆傷徵象');
    } else if (group === 'none') {
      alerts.push({ level: 'warn', text: '單純閉鎖性挫傷（皮膚完整無破損）原則上不申報創傷處置碼或換藥碼，避免健保核刪。' });
      if (part.hasNail) {
        clinicalChecklist.push('檢查有無甲下血腫（subungual hematoma），超過甲面 25–50% 且劇痛可評估放血減壓並排除末節指骨骨折');
      }
      clinicalChecklist.push('評估患處壓痛點、關節活動度（ROM）與遠端神經血管狀態（NV intact），必要時安排 X 光');
    } else if (group === 'abrasion') {
      primaryCodes.push(pickLengthCode('dressing', lengthCm));
      secondaryCodes.push(pickLengthCode('sup', lengthCm));
      alerts.push({ level: 'info', text: '單純表淺擦傷一般建議報 48011C–48013C（換藥）；若有明顯髒污需局部麻醉、刷洗除沙或擴創清創，詳載後可評估改報 48001C–48003C。' });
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

    // 膿瘍 I&D 與填塞排膿附加碼
    if (hasStatus(statuses, 'abscess')) {
      secondaryCodes.push(nhiCodes['48007C']);
      secondaryCodes.push(nhiCodes['48008C']);
      alerts.push({ level: 'warn', text: '合併化膿／膿瘍若執行切開引流（I&D），可評估加報 48007C（小膿瘍切開 194 點／個，上限 5 個）；填塞排膿換藥可評估 48008C（244 點）。' });
    }

    // 甲床受損 -> 拔指甲參考碼
    if (hasStatus(statuses, 'nail_damage') && part.hasNail) {
      secondaryCodes.push(nhiCodes['56006C']);
      secondaryCodes.push(nhiCodes['56007C']);
      clinicalChecklist.push('甲床受損請評估是否需拔除／回植指甲（56006C）以修補甲床，並排除開放性末節指／趾骨骨折（open tuft fracture）');
    }

    // 咬傷特別提醒
    if (woundType === 'bite') {
      alerts.push({ level: 'warn', text: '急診咬傷提醒：評估狂犬病風險（野生動物／流浪犬貓）、高風險咬傷（手部／臉部／穿刺／人咬）避免直接一期縫合，並評估預防性抗生素（Augmentin 首選）。' });
      clinicalChecklist.push('記錄咬傷來源（犬/貓/人/其他）、距受傷時間、疫苗史與是否進行延遲縫合');
    }

    if (hasStatus(statuses, 'foreign_body') && wMeta.supportsFB) {
      clinicalChecklist.push('異物傷建議記錄異物材質（玻璃/金屬/木屑）並視需要安排 X 光或超音波排除殘留');
    }
    if (hasStatus(statuses, 'infected')) {
      clinicalChecklist.push('感染傷口請記錄體溫、紅腫範圍、是否有波動感（fluctuance）或淋巴管炎／全身性敗血症徵象（qSOFA）');
    }
    if (hasStatus(statuses, 'tetanus')) {
      clinicalChecklist.push('確認前次破傷風疫苗施打時間：清潔小傷 >10 年追加 TT；髒污／穿刺／咬傷／開放骨折 >5 年追加 TT，未曾完整接種者評估 TIG');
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
   * 多處傷口「全身七區」併計演算（修正跨區數量加總、臉部／非臉部分列、同區異類分離）
   */
  function aggregateMultiWounds(items) {
    var regionBuckets = {};
    var icdMap = {};
    var assocMap = {};
    var abscessCount = 0;
    var nailDigitSet = {};
    var nailCount = 0;

    function getBucket(rId) {
      if (!regionBuckets[rId]) {
        regionBuckets[rId] = {
          region: global.TRAUMA_DATA.nhiRegions[rId],
          items: [],
          facialWounds: [],
          facialLen: 0,
          facialDeep: false,
          bodyWounds: [],
          bodyWoundLen: 0,
          bodyDeep: false,
          sutureItems: [],
          sutureLen: 0,
          dressingItems: [],
          dressingLen: 0,
          burnItems: [],
          maxBurnBsa: null,
          standaloneProcs: [],
          seenStandalone: {}
        };
      }
      return regionBuckets[rId];
    }

    items.forEach(function (item) {
      var bucket = getBucket(item.part.nhiRegion);
      bucket.items.push(item);

      if (!item.primaryIcd.notApplicable && !icdMap[item.primaryIcd.code]) {
        icdMap[item.primaryIcd.code] = item.primaryIcd;
      }
      item.associatedCodes.forEach(function (ac) {
        if (!assocMap[ac.code]) assocMap[ac.code] = ac;
      });

      var itemStatuses = item.statuses || [];
      if (hasStatus(itemStatuses, 'abscess')) abscessCount += 1;
      if (hasStatus(itemStatuses, 'nail_damage') && item.part.hasNail) {
        if (!nailDigitSet[item.part.id]) {
          nailDigitSet[item.part.id] = true;
          nailCount += 1;
        }
      }

      var grp = item.nhi.group;
      var len = parseFloat(item.lengthCm) || 0;

      if (grp === 'burn') {
        bucket.burnItems.push(item);
        var rank = { lt11: 1, '11_35': 2, '36_50': 3 };
        if (!bucket.maxBurnBsa || rank[item.burnBsa] > rank[bucket.maxBurnBsa]) {
          bucket.maxBurnBsa = item.burnBsa;
        }
      } else if (grp === 'facial_sup' || grp === 'facial_deep') {
        bucket.facialWounds.push(item);
        bucket.facialLen += len;
        if (grp === 'facial_deep') bucket.facialDeep = true;
      } else if (grp === 'sup' || grp === 'deep') {
        bucket.bodyWounds.push(item);
        bucket.bodyWoundLen += len;
        if (grp === 'deep') bucket.bodyDeep = true;
      } else if (grp === 'suture') {
        bucket.sutureItems.push(item);
        bucket.sutureLen += len;
      } else if (grp === 'dressing' || grp === 'abrasion') {
        bucket.dressingItems.push(item);
        bucket.dressingLen += len;
      } else if (grp === 'fracture' || grp === 'sprain' || grp === 'fb_removal') {
        item.nhi.primaryCodes.forEach(function (pc) {
          if (!bucket.seenStandalone[pc.code]) {
            bucket.seenStandalone[pc.code] = true;
            bucket.standaloneProcs.push(pc);
          }
        });
      }
    });

    var regionSummaries = [];
    var combinedMap = {};
    var combinedOrder = [];

    function addCombined(proc, qty, regionName) {
      var n = qty || 1;
      if (!combinedMap[proc.code]) {
        combinedMap[proc.code] = {
          code: proc.code,
          name: proc.name,
          points: proc.points,
          proc: proc,
          count: 0,
          regions: []
        };
        combinedOrder.push(proc.code);
      }
      combinedMap[proc.code].count += n;
      if (regionName && combinedMap[proc.code].regions.indexOf(regionName) === -1) {
        combinedMap[proc.code].regions.push(regionName);
      }
    }

    function round1(v) { return Math.round(v * 10) / 10; }

    Object.keys(regionBuckets).forEach(function (rId) {
      var b = regionBuckets[rId];
      var rName = b.region.name;
      var recs = [];
      var notes = [];
      var mergedWarning = false;
      var effectiveLen = 0;

      if (b.facialWounds.length > 0) {
        var fLen = round1(b.facialLen);
        var fCode = pickLengthCode(b.facialDeep ? 'facial_deep' : 'facial_sup', fLen);
        recs.push(fCode);
        addCombined(fCode, 1, rName);
        effectiveLen += fLen;
        if (b.facialWounds.length > 1) {
          mergedWarning = true;
          notes.push('同區臉部 ' + b.facialWounds.length + ' 處創傷合併計長 ' + fLen + ' cm → ' + fCode.code);
        }
      }

      if (b.bodyWounds.length > 0) {
        var wLen = round1(b.bodyWoundLen);
        var wCode = pickLengthCode(b.bodyDeep ? 'deep' : 'sup', wLen);
        recs.push(wCode);
        addCombined(wCode, 1, rName);
        effectiveLen += wLen;
        if (b.bodyWounds.length > 1) {
          mergedWarning = true;
          notes.push('同區 ' + b.bodyWounds.length + ' 處創傷合併計長 ' + wLen + ' cm → ' + wCode.code);
        }
      }

      if (b.facialWounds.length > 0 && b.bodyWounds.length > 0) {
        notes.push('同屬頭頸區但臉部與非臉部創傷碼分列，請附處置前後照片與病歷繪圖說明');
      }

      if (b.sutureItems.length > 0) {
        var sLen = round1(b.sutureLen);
        var sCode = pickLengthCode('suture', sLen);
        recs.push(sCode);
        addCombined(sCode, 1, rName);
        effectiveLen += sLen;
        if (b.sutureItems.length > 1) {
          mergedWarning = true;
          notes.push('同區拆線 ' + b.sutureItems.length + ' 處合併計長 ' + sLen + ' cm → ' + sCode.code);
        }
      }

      if (b.dressingItems.length > 0) {
        var dLen = round1(b.dressingLen);
        if (b.facialWounds.length > 0 || b.bodyWounds.length > 0) {
          notes.push('同區另有表淺擦傷／換藥 ' + dLen + ' cm，原則併入同次創傷處置照護，不另重複申報換藥碼');
        } else {
          var dCode = pickLengthCode('dressing', dLen);
          recs.push(dCode);
          addCombined(dCode, 1, rName);
          effectiveLen += dLen;
          if (b.dressingItems.length > 1) {
            mergedWarning = true;
            notes.push('同區換藥／擦傷 ' + b.dressingItems.length + ' 處合併計長 ' + dLen + ' cm → ' + dCode.code);
          }
        }
      }

      if (b.burnItems.length > 0) {
        var bCode = b.maxBurnBsa === '36_50' ? nhiCodes['48016B'] : (b.maxBurnBsa === '11_35' ? nhiCodes['48015B'] : nhiCodes['48014C']);
        recs.push(bCode);
        addCombined(bCode, 1, rName);
        if (b.burnItems.length > 1) {
          mergedWarning = true;
          notes.push('同區多處燒燙傷建議合併評估總面積 (BSA) → ' + bCode.code);
        }
      }

      b.standaloneProcs.forEach(function (sp) {
        if (!recs.some(function (x) { return x.code === sp.code; })) recs.push(sp);
        addCombined(sp, 1, rName);
      });

      regionSummaries.push({
        region: b.region,
        items: b.items,
        totalLength: round1(effectiveLen),
        recommendedCodes: recs,
        notes: notes,
        mergedWarning: mergedWarning
      });
    });

    if (abscessCount > 0) {
      addCombined(nhiCodes['48007C'], Math.min(abscessCount, 5), '跨區膿瘍');
    }
    if (nailCount > 0) {
      addCombined(nhiCodes['56006C'], 1, '拔甲首指');
      if (nailCount > 1) {
        addCombined(nhiCodes['56007C'], nailCount - 1, '拔甲加指');
      }
    }

    var combinedProcedures = combinedOrder.map(function (c) { return combinedMap[c]; });

    function formatProc(cp) {
      return cp.count > 1 ? (cp.code + ' × ' + cp.count) : cp.code;
    }

    var lines = ['【木子澄安診所 外傷診斷與健保處置摘要】'];
    lines.push('主診斷 ICD-10-CM：');
    Object.keys(icdMap).forEach(function (c) { lines.push('  - ' + c + ' ' + icdMap[c].zh); });
    var assocKeys = Object.keys(assocMap);
    if (assocKeys.length > 0) {
      lines.push('關聯／附加診斷碼：');
      assocKeys.forEach(function (c) { lines.push('  - ' + c + ' ' + assocMap[c].zh); });
    }
    lines.push('傷病明細（健保七區併計，共 ' + regionSummaries.length + ' 區 / ' + items.length + ' 處）：');
    regionSummaries.forEach(function (rs) {
      var partNames = rs.items.map(function (it) {
        var w = woundTypeMap[it.woundType];
        var detail = w.isBurn ? it.burnBsaLabel : (w.id === 'fracture' ? (it.fractureOpen ? '開放' : '閉鎖') : (w.id === 'sprain' || w.id === 'foreign_body_removal' ? w.name : (it.lengthCm + ' cm')));
        return it.part.name + ' ' + w.name + ' (' + detail + ')';
      }).join('、');
      var recText = rs.recommendedCodes.length ? rs.recommendedCodes.map(function (r) { return r.code; }).join(' + ') : '不建議申報創傷處置碼';
      lines.push('  - [' + rs.region.name + '] ' + partNames + (rs.totalLength > 0 ? '，有效計長 ' + rs.totalLength + ' cm' : '') + ' → 建議 ' + recText);
    });
    if (combinedProcedures.length > 0) {
      lines.push('彙整建議處置碼：' + combinedProcedures.map(formatProc).join('、'));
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
  global.TRAUMA_DATA.woundCategories = woundCategories;
  global.TRAUMA_DATA.woundTypes = woundTypes;
  global.TRAUMA_DATA.woundTypeMap = woundTypeMap;
  global.TRAUMA_DATA.encounterOptions = encounterOptions;
  global.TRAUMA_DATA.woundStatuses = woundStatuses;
  global.TRAUMA_DATA.nhiCodes = nhiCodes;
  global.TRAUMA_DATA.clinicalPresets = clinicalPresets;
  global.TRAUMA_DATA.resolvePrimaryIcd = resolvePrimaryIcd;
  global.TRAUMA_DATA.resolveAssociatedCodes = resolveAssociatedCodes;
  global.TRAUMA_DATA.computeNhiSuggestions = computeNhiSuggestions;
  global.TRAUMA_DATA.aggregateMultiWounds = aggregateMultiWounds;
})(window);
