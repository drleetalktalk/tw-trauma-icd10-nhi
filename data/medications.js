/*
 * 急診／診所外傷常見抗生素、破傷風與外用藥品健保參考碼
 * ------------------------------------------------------------
 * 重要提醒：
 *  - 台灣健保學名藥有多家廠牌，健保藥品碼（AC.../BB.../KC.../X000...）
 *    會隨院所進藥廠牌而異，以下皆為「具代表性之常見參考健保碼」。
 *  - 您可直接於 GitHub 網頁版編輯本檔，置換為自家診所／醫院實際進藥代碼！
 */
(function (global) {
  'use strict';

  var medications = [
    // ── 破傷風預防製劑 ──
    {
      id: 'tt',
      category: 'tetanus',
      categoryLabel: '破傷風預防',
      name: 'Tetanus Toxoid (TT) 吸著破傷風類毒素',
      spec: '0.5 mL / Amp（主動免疫）',
      nhiCodes: ['X000177206', 'KC01218206'],
      primaryCode: 'X000177206',
      dosing: '成人 0.5 mL IM，健保規定每人每次處方限申報 0.5 mL',
      indications: '清潔小傷 >10 年未追加；髒污／穿刺／咬傷／開放性骨折 >5 年未追加（請搭配 Z23）',
      caution: '建議於病歷記載前次疫苗施打年限與本次受傷風險分級。'
    },
    {
      id: 'tig',
      category: 'tetanus',
      categoryLabel: '破傷風預防',
      name: 'Tetanus Immunoglobulin (TIG) 破傷風免疫球蛋白',
      spec: '250 IU / Syringe（被動免疫）',
      nhiCodes: ['KC00461265'],
      primaryCode: 'KC00461265',
      dosing: '成人 250 IU IM（須與 TT 疫苗分開不同肢體部位施打）',
      indications: '高風險髒污傷口（鐵釘／土壤／動物咬／開放性骨折）且過去疫苗史不明或未滿 3 劑者',
      caution: '高單價生物製劑，病歷務必載明疫苗接種史不明或高風險傷口理由。'
    },

    // ── 口服系統性抗生素 ──
    {
      id: 'augmentin',
      category: 'oral_abx',
      categoryLabel: '口服抗生素',
      name: 'Amoxicillin / Clavulanate (Augmentin / Curam)',
      spec: '1g (875/125 mg) 膜衣錠',
      nhiCodes: ['BB24808100', 'BC224471E1', 'BC22931116'],
      primaryCode: 'BB24808100',
      dosing: '成人常用 1g Q12H PO（療程 3–7 天，依感染程度調整）',
      indications: '【首選】動物／人類咬傷、重度汙染傷口、口腔周邊撕裂傷、開放性骨折預防',
      caution: 'Penicillin 過敏者禁用；腎功能不佳須調整頻次（eGFR <30）。'
    },
    {
      id: 'cephalexin',
      category: 'oral_abx',
      categoryLabel: '口服抗生素',
      name: 'Cephalexin (Keflex / 賜福力欣)',
      spec: '500 mg 膠囊（一代頭孢）',
      nhiCodes: ['AC15660100', 'AC37523100'],
      primaryCode: 'AC15660100',
      dosing: '成人常用 500 mg Q6H PO（療程 5–7 天）',
      indications: '【首選】單純性非化膿蜂窩性組織炎、表淺皮膚軟組織感染（MSSA / Streptococcus）',
      caution: '不涵蓋厭氧菌與 MRSA；嚴重 β-lactam 過敏史改選 Clindamycin 或 Doxycycline。'
    },
    {
      id: 'clindamycin',
      category: 'oral_abx',
      categoryLabel: '口服抗生素',
      name: 'Clindamycin (克林達黴素)',
      spec: '150 mg / 300 mg 膠囊',
      nhiCodes: ['AC36971100', 'AC439911G0'],
      primaryCode: 'AC36971100',
      dosing: '成人常用 300 mg Q6–8H PO（150 mg 膠囊碼：AC439911G0）',
      indications: '【替代／MRSA】Penicillin 過敏替代、化膿性膿瘍／疑似 CA-MRSA、合併厭氧菌感染',
      caution: '衛教留意嚴重腹瀉／困難梭狀桿菌偽膜性腸炎（C. diff）警訊。'
    },
    {
      id: 'doxycycline',
      category: 'oral_abx',
      categoryLabel: '口服抗生素',
      name: 'Doxycycline (多喜黴素)',
      spec: '100 mg 膠囊／腸溶錠',
      nhiCodes: ['AC35692100', 'AC23648100'],
      primaryCode: 'AC35692100',
      dosing: '成人常用 100 mg Q12H PO（大量配水、飯後服藥避免站臥過快）',
      indications: '【特殊環境／CA-MRSA】海水／海鮮刺傷（Vibrio）、泥土外傷、門診 CA-MRSA 皮膚感染',
      caution: '孕婦、哺乳婦女及 8 歲以下兒童禁用；注意防曬（光敏感反應）與食道刺激。'
    },

    // ── 外用抗生素與燒燙傷藥膏 ──
    {
      id: 'mupirocin',
      category: 'topical',
      categoryLabel: '外用藥膏',
      name: 'Mupirocin 2% Ointment (膚利舒／利膚癒康)',
      spec: '2%, 15g / tube',
      nhiCodes: ['AC49744335'],
      primaryCode: 'AC49744335',
      dosing: 'BID–TID 局部薄塗於清潔傷口',
      indications: '表淺創傷／擦傷防感染、膿皮症、臉部燒燙傷或局部金黃色葡萄球菌感染（含部分 MRSA）',
      caution: '避免大面積長期使用（尤其腎功能不全者注意 PEG 基底吸收）。'
    },
    {
      id: 'fusidic',
      category: 'topical',
      categoryLabel: '外用藥膏',
      name: 'Fusidic acid 2% Cream (褐黴素／膚得舒)',
      spec: '2%, 5g–15g / tube',
      nhiCodes: ['AC49339321', 'AC48088321', 'AC56711335'],
      primaryCode: 'AC49339321',
      dosing: 'BID–TID 局部塗抹',
      indications: '一般縫合傷口、表淺擦傷／撕裂傷與輕微葡萄球菌／鏈球菌皮膚感染',
      caution: '避免接觸眼睛；若紅腫熱痛範圍擴大應升級評估口服抗生素。'
    },
    {
      id: 'ssd',
      category: 'topical',
      categoryLabel: '外用藥膏',
      name: 'Silver Sulfadiazine 1% Cream (SSD 燙傷藥膏)',
      spec: '1% 外用乳膏（磺胺銀）',
      nhiCodes: ['AC29047321'],
      primaryCode: 'AC29047321',
      dosing: 'QD–BID 清創換藥後厚敷（約 1–2 mm）',
      indications: '肢體／軀幹二度以上燒燙傷預防感染',
      caution: '【禁忌】避開臉部（易色素沉澱）、磺胺過敏、G6PD 蠶豆症及新生兒／足月孕婦。'
    }
  ];

  var medMap = {};
  medications.forEach(function (m) { medMap[m.id] = m; });

  function hasStatus(statuses, id) {
    if (!statuses) return false;
    if (typeof statuses.has === 'function') return statuses.has(id);
    return Array.isArray(statuses) && statuses.indexOf(id) !== -1;
  }

  function pushRec(list, seen, medId, priority, reason) {
    if (seen[medId] || !medMap[medId]) return;
    seen[medId] = true;
    list.push({
      med: medMap[medId],
      priority: priority, // 'first' | 'alt' | 'eval'
      reason: reason
    });
  }

  function recommendMedications(config) {
    var part = config.part;
    var woundType = config.woundType;
    var fractureOpen = !!config.fractureOpen;
    var statuses = config.statuses || [];
    var isInfected = hasStatus(statuses, 'infected');
    var isAbscess = hasStatus(statuses, 'abscess');
    var isPostop = hasStatus(statuses, 'postop_infection');
    var needTetanus = hasStatus(statuses, 'tetanus');

    var recs = [];
    var seen = {};

    // 咬傷：Augmentin 首選 + TT/TIG + 過敏替代
    if (woundType === 'bite') {
      pushRec(recs, seen, 'augmentin', 'first', '動物／人類咬傷預防性抗生素首選（涵蓋 Pasteurella、厭氧菌）');
      pushRec(recs, seen, 'tt', 'first', '咬傷屬破傷風高風險傷口，>5 年未施打建議追加');
      pushRec(recs, seen, 'tig', 'eval', '未完整接種或疫苗史不明之嚴重咬傷評估');
      pushRec(recs, seen, 'clindamycin', 'alt', 'Penicillin 過敏替代（臨床常評估加 Doxycycline）');
    }

    // 開放性骨折：Augmentin + TT/TIG
    if (woundType === 'fracture' && fractureOpen) {
      pushRec(recs, seen, 'augmentin', 'first', '開放性骨折急診應儘速給予預防性抗生素（轉診前可先給予首劑）');
      pushRec(recs, seen, 'tt', 'first', '開放性骨折屬破傷風高風險，>5 年未施打須追加');
      pushRec(recs, seen, 'tig', 'eval', '重度污染且疫苗史不明者評估');
    }

    // 蜂窩性組織炎／感染
    if (isInfected || isPostop) {
      pushRec(recs, seen, 'cephalexin', 'first', '單純非化膿性蜂窩性組織炎首選（MSSA / Streptococcus）');
      pushRec(recs, seen, 'clindamycin', 'alt', 'Penicillin 過敏或懷疑 MRSA／厭氧菌感染替代');
      pushRec(recs, seen, 'augmentin', 'alt', '若位於手部、臉部、會陰或合併髒污咬傷考量改選');
    }

    // 化膿／膿瘍
    if (isAbscess) {
      pushRec(recs, seen, 'clindamycin', 'first', '化膿／膿瘍（疑似 CA-MRSA）口服覆蓋選項');
      pushRec(recs, seen, 'doxycycline', 'first', 'CA-MRSA 門診口服首選之一（孕婦與 <8 歲兒童禁用）');
      pushRec(recs, seen, 'mupirocin', 'alt', 'I&D 後周邊皮膚局部輔助');
    }

    // 穿刺傷（鐵釘／髒污風險）
    if (woundType === 'puncture') {
      pushRec(recs, seen, 'tt', 'first', '穿刺傷（如鐵釘／木屑）屬高風險，>5 年未追加建議施打');
      pushRec(recs, seen, 'tig', 'eval', '若過去未完整接種 3 劑以上或史不明者評估');
      pushRec(recs, seen, 'doxycycline', 'alt', '若為海水／海鮮／泥土刺傷優先考量');
      pushRec(recs, seen, 'augmentin', 'alt', '深部穿刺或足底穿鞋刺傷（另須留意 Pseudomonas）');
    }

    // 撕裂傷／擦傷／皮膚異物外用
    if (woundType === 'laceration' || woundType === 'abrasion' || (woundType === 'foreign_body_removal' && part && part.fbMode === 'skin')) {
      pushRec(recs, seen, 'mupirocin', 'first', '表淺傷口或縫合後局部預防感染常用');
      pushRec(recs, seen, 'fusidic', 'alt', '表淺葡萄球菌／鏈球菌創傷外用替代');
      if (woundType === 'laceration' || needTetanus) {
        pushRec(recs, seen, 'tt', 'eval', '若傷口髒污或超過 5–10 年未追加破傷風疫苗');
      }
    }

    // 燒燙傷
    if (woundType === 'burn2' || woundType === 'burn3') {
      if (part && part.isFace) {
        pushRec(recs, seen, 'mupirocin', 'first', '臉部燒燙傷首選溫和抗生素軟膏（避開 SSD 防止色素沉澱）');
      } else {
        pushRec(recs, seen, 'ssd', 'first', '非臉部二度以上燒燙傷常用（確認無蠶豆症／磺胺過敏）');
        pushRec(recs, seen, 'mupirocin', 'alt', '臉部、G6PD 或磺胺過敏患者替代');
      }
      pushRec(recs, seen, 'tt', 'eval', '深二度／三度燒燙傷確認破傷風免疫史');
    }

    // 明確勾選需破傷風
    if (needTetanus) {
      pushRec(recs, seen, 'tt', 'first', '已勾選需追加破傷風疫苗（主動免疫）');
      pushRec(recs, seen, 'tig', 'eval', '若疫苗史不明且傷口污染嚴重者評估併用 TIG');
    }

    return recs;
  }

  global.TRAUMA_DATA = global.TRAUMA_DATA || {};
  global.TRAUMA_DATA.medications = medications;
  global.TRAUMA_DATA.medMap = medMap;
  global.TRAUMA_DATA.recommendMedications = recommendMedications;
})(window);
