/*
 * 台灣急診／診所外傷 ICD-10-CM (2023 年版) 部位與代碼對照資料 (v2)
 * ------------------------------------------------------------
 * 說明：
 * 1. 所有 icd 欄位統一為 6 位英數字前綴（含點號為 7 字元，如 "S51.811"、"S00.01X"），
 *    程式會依據就醫階段自動補上第 7 碼：
 *      - A：初期照護（骨折為閉鎖性初期照護）
 *      - B：開放性骨折初期照護（僅骨折）
 *      - D：後續照護／常規癒合
 *      - S：後遺症 (Sequela)
 * 2. 新增：
 *      - fb / fb_conj / fb_skin：異物傷（含眼角膜、結膜囊、外耳道、鼻腔與表淺皮膚）
 *      - fracture + orthoProfile：骨折代碼與對應副木／石膏／徒手復位／脫位碼
 *      - sprain：扭傷／肌肉肌腱拉傷代碼（無關節部位之頭部設為 null）
 * 3. nhiRegion 對應台灣健保創傷處置「全身七區併計」分類。
 * 4. 如需擴充部位或微調代碼，可直接於 GitHub 網頁版編輯此檔並 Commit。
 */
(function (global) {
  'use strict';

  var nhiRegions = {
    head_neck: { id: 'head_neck', name: '頭頸部', shortName: '頭頸' },
    trunk_front: { id: 'trunk_front', name: '軀幹前', shortName: '軀前' },
    trunk_back: { id: 'trunk_back', name: '軀幹後', shortName: '軀後' },
    upper_right: { id: 'upper_right', name: '右上肢', shortName: '右上' },
    upper_left: { id: 'upper_left', name: '左上肢', shortName: '左上' },
    lower_right: { id: 'lower_right', name: '右下肢', shortName: '右下' },
    lower_left: { id: 'lower_left', name: '左下肢', shortName: '左下' }
  };

  function makeOpenWound(prefix, sideDigit) {
    return {
      lac_wo: prefix + '1' + sideDigit,
      lac_w: prefix + '2' + sideDigit,
      punc_wo: prefix + '3' + sideDigit,
      punc_w: prefix + '4' + sideDigit,
      bite: prefix + '5' + sideDigit
    };
  }

  function makePart(cfg) {
    return Object.assign({
      isFace: false,
      hasNail: false,
      fbMode: 'skin',
      side: 'mid',
      zoomView: null,
      orthoProfile: null,
      fractureNote: null
    }, cfg);
  }

  var bodyParts = {
    // ── 頭臉頸部 (head_neck) ──────────────────────────────────
    scalp: makePart({
      id: 'scalp', name: '頭皮', enName: 'Scalp', group: '頭臉頸部',
      nhiRegion: 'head_neck', zoomView: 'head', isFace: false, side: 'mid',
      keywords: ['頭皮', '頭頂', '後腦', '撞到頭', '頭部外傷', 'scalp', 'head'],
      cellulitis: { code: 'L03.811', zh: '頭部（臉部除外）蜂窩性組織炎', en: 'Cellulitis of head [any part, except face]' },
      abscess: { code: 'L02.811', zh: '頭部（臉部除外）皮膚膿瘍', en: 'Cutaneous abscess of head [any part, except face]' },
      orthoProfile: { boneZh: '顱骨穹窿', boneEn: 'vault of skull', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      icd: {
        abrasion: 'S00.01X', contusion: 'S00.03X',
        lac_wo: 'S01.01X', lac_w: 'S01.02X', punc_wo: 'S01.03X', punc_w: 'S01.04X', bite: 'S01.05X',
        fb: 'S00.05X', fracture: 'S02.0XX', sprain: null,
        burn1: 'T20.19X', burn2: 'T20.29X', burn3: 'T20.39X'
      }
    }),
    face_other: makePart({
      id: 'face_other', name: '額頭／臉頰／下巴', enName: 'Face (forehead, cheek, chin)', group: '頭臉頸部',
      nhiRegion: 'head_neck', zoomView: 'head', isFace: true, side: 'mid',
      keywords: ['臉', '臉部', '額頭', '眉毛', '臉頰', '下巴', '破相', 'face', 'forehead', 'cheek', 'chin'],
      cellulitis: { code: 'L03.211', zh: '臉部蜂窩性組織炎', en: 'Cellulitis of face' },
      abscess: { code: 'L02.01', zh: '臉部皮膚膿瘍', en: 'Cutaneous abscess of face' },
      orthoProfile: { boneZh: '顴骨／上頷骨', boneEn: 'malar/maxillary bones', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      icd: {
        abrasion: 'S00.81X', contusion: 'S00.83X',
        lac_wo: 'S01.81X', lac_w: 'S01.82X', punc_wo: 'S01.83X', punc_w: 'S01.84X', bite: 'S01.85X',
        fb: 'S00.85X', fracture: 'S02.400', sprain: null,
        burn1: 'T20.10X', burn2: 'T20.20X', burn3: 'T20.30X'
      }
    }),
    eyelid_r: makePart({
      id: 'eyelid_r', name: '右眼瞼及眼周', enName: 'Right eyelid and periocular area', group: '頭臉頸部',
      nhiRegion: 'head_neck', zoomView: 'head', isFace: true, fbMode: 'eye', side: 'right',
      keywords: ['右眼', '眼睛', '角膜', '結膜', '眼皮', '眼周', '眼眶', '鐵屑', '異物進眼', 'right eye', 'cornea'],
      cellulitis: { code: 'L03.213', zh: '眼眶周圍蜂窩性組織炎（如僅臉部可改選 L03.211）', en: 'Periorbital cellulitis' },
      abscess: { code: 'L02.01', zh: '臉部皮膚膿瘍', en: 'Cutaneous abscess of face' },
      orthoProfile: { boneZh: '右側眼眶底', boneEn: 'right orbital floor', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      icd: {
        abrasion: 'S00.211', contusion: 'S00.11X',
        lac_wo: 'S01.111', lac_w: 'S01.121', punc_wo: 'S01.131', punc_w: 'S01.141', bite: 'S01.151',
        fb: 'T15.01X', fb_conj: 'T15.11X', fb_skin: 'S00.251',
        fracture: 'S02.31X', sprain: null,
        burn1: 'T20.10X', burn2: 'T20.20X', burn3: 'T20.30X'
      }
    }),
    eyelid_l: makePart({
      id: 'eyelid_l', name: '左眼瞼及眼周', enName: 'Left eyelid and periocular area', group: '頭臉頸部',
      nhiRegion: 'head_neck', zoomView: 'head', isFace: true, fbMode: 'eye', side: 'left',
      keywords: ['左眼', '眼睛', '角膜', '結膜', '眼皮', '眼周', '眼眶', '鐵屑', '異物進眼', 'left eye', 'cornea'],
      cellulitis: { code: 'L03.213', zh: '眼眶周圍蜂窩性組織炎（如僅臉部可改選 L03.211）', en: 'Periorbital cellulitis' },
      abscess: { code: 'L02.01', zh: '臉部皮膚膿瘍', en: 'Cutaneous abscess of face' },
      orthoProfile: { boneZh: '左側眼眶底', boneEn: 'left orbital floor', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      icd: {
        abrasion: 'S00.212', contusion: 'S00.12X',
        lac_wo: 'S01.112', lac_w: 'S01.122', punc_wo: 'S01.132', punc_w: 'S01.142', bite: 'S01.152',
        fb: 'T15.02X', fb_conj: 'T15.12X', fb_skin: 'S00.252',
        fracture: 'S02.32X', sprain: null,
        burn1: 'T20.10X', burn2: 'T20.20X', burn3: 'T20.30X'
      }
    }),
    nose: makePart({
      id: 'nose', name: '鼻部', enName: 'Nose', group: '頭臉頸部',
      nhiRegion: 'head_neck', zoomView: 'head', isFace: true, fbMode: 'nose', side: 'mid',
      keywords: ['鼻子', '鼻樑', '鼻翼', '鼻腔', '鼻異物', '鼻骨', 'nose'],
      cellulitis: { code: 'L03.211', zh: '臉部蜂窩性組織炎', en: 'Cellulitis of face' },
      abscess: { code: 'L02.01', zh: '臉部皮膚膿瘍', en: 'Cutaneous abscess of face' },
      orthoProfile: { boneZh: '鼻骨', boneEn: 'nasal bones', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      icd: {
        abrasion: 'S00.31X', contusion: 'S00.33X',
        lac_wo: 'S01.21X', lac_w: 'S01.22X', punc_wo: 'S01.23X', punc_w: 'S01.24X', bite: 'S01.25X',
        fb: 'T17.1XX', fb_skin: 'S00.35X',
        fracture: 'S02.2XX', sprain: null,
        burn1: 'T20.15X', burn2: 'T20.25X', burn3: 'T20.35X'
      }
    }),
    ear_r: makePart({
      id: 'ear_r', name: '右耳部', enName: 'Right ear', group: '頭臉頸部',
      nhiRegion: 'head_neck', zoomView: 'head', isFace: true, fbMode: 'ear', side: 'right',
      keywords: ['右耳', '耳道', '耳廓', '耳垂', '耳朵異物', '蟲進耳朵', 'right ear'],
      cellulitis: { code: 'L03.211', zh: '臉部蜂窩性組織炎', en: 'Cellulitis of face' },
      abscess: { code: 'L02.01', zh: '臉部皮膚膿瘍', en: 'Cutaneous abscess of face' },
      orthoProfile: { boneZh: '顱底／顳骨', boneEn: 'base of skull / temporal bone', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      icd: {
        abrasion: 'S00.411', contusion: 'S00.431',
        lac_wo: 'S01.311', lac_w: 'S01.321', punc_wo: 'S01.331', punc_w: 'S01.341', bite: 'S01.351',
        fb: 'T16.1XX', fb_skin: 'S00.451',
        fracture: 'S02.19X', sprain: null,
        burn1: 'T20.111', burn2: 'T20.211', burn3: 'T20.311'
      }
    }),
    ear_l: makePart({
      id: 'ear_l', name: '左耳部', enName: 'Left ear', group: '頭臉頸部',
      nhiRegion: 'head_neck', zoomView: 'head', isFace: true, fbMode: 'ear', side: 'left',
      keywords: ['左耳', '耳道', '耳廓', '耳垂', '耳朵異物', '蟲進耳朵', 'left ear'],
      cellulitis: { code: 'L03.211', zh: '臉部蜂窩性組織炎', en: 'Cellulitis of face' },
      abscess: { code: 'L02.01', zh: '臉部皮膚膿瘍', en: 'Cutaneous abscess of face' },
      orthoProfile: { boneZh: '顱底／顳骨', boneEn: 'base of skull / temporal bone', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      icd: {
        abrasion: 'S00.412', contusion: 'S00.432',
        lac_wo: 'S01.312', lac_w: 'S01.322', punc_wo: 'S01.332', punc_w: 'S01.342', bite: 'S01.352',
        fb: 'T16.2XX', fb_skin: 'S00.452',
        fracture: 'S02.19X', sprain: null,
        burn1: 'T20.112', burn2: 'T20.212', burn3: 'T20.312'
      }
    }),
    lip: makePart({
      id: 'lip', name: '嘴唇', enName: 'Lip', group: '頭臉頸部',
      nhiRegion: 'head_neck', zoomView: 'head', isFace: true, side: 'mid',
      keywords: ['嘴唇', '唇', '上唇', '下唇', '口角', '咬到嘴唇', 'lip'],
      cellulitis: { code: 'L03.211', zh: '臉部蜂窩性組織炎', en: 'Cellulitis of face' },
      abscess: { code: 'L02.01', zh: '臉部皮膚膿瘍', en: 'Cutaneous abscess of face' },
      orthoProfile: { boneZh: '下頷骨', boneEn: 'mandible', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      icd: {
        abrasion: 'S00.511', contusion: 'S00.531',
        lac_wo: 'S01.511', lac_w: 'S01.521', punc_wo: 'S01.531', punc_w: 'S01.541', bite: 'S01.551',
        fb: 'S00.551', fracture: 'S02.600', sprain: null,
        burn1: 'T20.12X', burn2: 'T20.22X', burn3: 'T20.32X'
      }
    }),
    neck: makePart({
      id: 'neck', name: '頸部', enName: 'Neck', group: '頭臉頸部',
      nhiRegion: 'head_neck', zoomView: 'head', isFace: false, side: 'mid',
      keywords: ['脖子', '頸部', '頸椎', '落枕', '甩鞭', '頸側', '後頸', 'neck', 'whiplash'],
      cellulitis: { code: 'L03.221', zh: '頸部蜂窩性組織炎', en: 'Cellulitis of neck' },
      abscess: { code: 'L02.11', zh: '頸部皮膚膿瘍', en: 'Cutaneous abscess of neck' },
      orthoProfile: { boneZh: '頸椎', boneEn: 'cervical vertebra', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      icd: {
        abrasion: 'S10.91X', contusion: 'S10.93X',
        lac_wo: 'S11.91X', lac_w: 'S11.92X', punc_wo: 'S11.93X', punc_w: 'S11.94X', bite: 'S11.95X',
        fb: 'S10.95X', fracture: 'S12.9XX', sprain: 'S13.4XX',
        burn1: 'T20.17X', burn2: 'T20.27X', burn3: 'T20.37X'
      }
    }),

    // ── 軀幹前／後 (trunk_front / trunk_back) ────────────────
    chest_front_r: makePart({
      id: 'chest_front_r', name: '右前胸壁', enName: 'Right front wall of thorax', group: '軀幹',
      nhiRegion: 'trunk_front', side: 'right',
      keywords: ['右胸', '前胸', '胸口', '肋骨', 'chest', 'rib'],
      cellulitis: { code: 'L03.313', zh: '胸壁蜂窩性組織炎', en: 'Cellulitis of chest wall' },
      abscess: { code: 'L02.213', zh: '胸壁皮膚膿瘍', en: 'Cutaneous abscess of chest wall' },
      orthoProfile: { boneZh: '右側肋骨（單根示例）', boneEn: 'one rib, right side', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      fractureNote: '多根右側肋骨骨折請改用 S22.41XA',
      icd: Object.assign({
        abrasion: 'S20.311', contusion: 'S20.211', fb: 'S20.351',
        fracture: 'S22.31X', sprain: 'S23.3XX',
        burn1: 'T21.11X', burn2: 'T21.21X', burn3: 'T21.31X'
      }, makeOpenWound('S21.1', '1'))
    }),
    chest_front_l: makePart({
      id: 'chest_front_l', name: '左前胸壁', enName: 'Left front wall of thorax', group: '軀幹',
      nhiRegion: 'trunk_front', side: 'left',
      keywords: ['左胸', '前胸', '胸口', '肋骨', 'chest', 'rib'],
      cellulitis: { code: 'L03.313', zh: '胸壁蜂窩性組織炎', en: 'Cellulitis of chest wall' },
      abscess: { code: 'L02.213', zh: '胸壁皮膚膿瘍', en: 'Cutaneous abscess of chest wall' },
      orthoProfile: { boneZh: '左側肋骨（單根示例）', boneEn: 'one rib, left side', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      fractureNote: '多根左側肋骨骨折請改用 S22.42XA',
      icd: Object.assign({
        abrasion: 'S20.312', contusion: 'S20.212', fb: 'S20.352',
        fracture: 'S22.32X', sprain: 'S23.3XX',
        burn1: 'T21.11X', burn2: 'T21.21X', burn3: 'T21.31X'
      }, makeOpenWound('S21.1', '2'))
    }),
    abdomen: makePart({
      id: 'abdomen', name: '腹壁', enName: 'Abdominal wall', group: '軀幹',
      nhiRegion: 'trunk_front', side: 'mid',
      keywords: ['腹部', '肚子', '肚皮', '腹壁', 'abdomen'],
      cellulitis: { code: 'L03.311', zh: '腹壁蜂窩性組織炎', en: 'Cellulitis of abdominal wall' },
      abscess: { code: 'L02.211', zh: '腹壁皮膚膿瘍', en: 'Cutaneous abscess of abdominal wall' },
      orthoProfile: { boneZh: '腰椎（未明示）', boneEn: 'lumbar vertebra', splintCode: null, castCode: null, reductionCode: '64042C', dislocationCode: null },
      icd: {
        abrasion: 'S30.811', contusion: 'S30.1XX',
        lac_wo: 'S31.119', lac_w: 'S31.129', punc_wo: 'S31.139', punc_w: 'S31.149', bite: 'S31.159',
        fb: 'S30.851', fracture: 'S32.009', sprain: 'S33.5XX',
        burn1: 'T21.12X', burn2: 'T21.22X', burn3: 'T21.32X'
      }
    }),
    chest_back_r: makePart({
      id: 'chest_back_r', name: '右後胸壁（上背）', enName: 'Right back wall of thorax', group: '軀幹',
      nhiRegion: 'trunk_back', side: 'right',
      keywords: ['右上背', '後胸', '背部', '肩胛', '胸椎', '肋骨', 'back'],
      cellulitis: { code: 'L03.312', zh: '背部蜂窩性組織炎', en: 'Cellulitis of back [any part, except buttock]' },
      abscess: { code: 'L02.212', zh: '背部皮膚膿瘍', en: 'Cutaneous abscess of back [any part, except buttock]' },
      orthoProfile: { boneZh: '右側肋骨（單根示例）', boneEn: 'one rib, right side', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      fractureNote: '多根右側肋骨骨折請改用 S22.41XA',
      icd: Object.assign({
        abrasion: 'S20.411', contusion: 'S20.221', fb: 'S20.451',
        fracture: 'S22.31X', sprain: 'S23.3XX',
        burn1: 'T21.13X', burn2: 'T21.23X', burn3: 'T21.33X'
      }, makeOpenWound('S21.2', '1'))
    }),
    chest_back_l: makePart({
      id: 'chest_back_l', name: '左後胸壁（上背）', enName: 'Left back wall of thorax', group: '軀幹',
      nhiRegion: 'trunk_back', side: 'left',
      keywords: ['左上背', '後胸', '背部', '肩胛', '胸椎', '肋骨', 'back'],
      cellulitis: { code: 'L03.312', zh: '背部蜂窩性組織炎', en: 'Cellulitis of back [any part, except buttock]' },
      abscess: { code: 'L02.212', zh: '背部皮膚膿瘍', en: 'Cutaneous abscess of back [any part, except buttock]' },
      orthoProfile: { boneZh: '左側肋骨（單根示例）', boneEn: 'one rib, left side', splintCode: null, castCode: null, reductionCode: null, dislocationCode: null },
      fractureNote: '多根左側肋骨骨折請改用 S22.42XA',
      icd: Object.assign({
        abrasion: 'S20.412', contusion: 'S20.222', fb: 'S20.452',
        fracture: 'S22.32X', sprain: 'S23.3XX',
        burn1: 'T21.13X', burn2: 'T21.23X', burn3: 'T21.33X'
      }, makeOpenWound('S21.2', '2'))
    }),
    lower_back: makePart({
      id: 'lower_back', name: '下背部／腰部', enName: 'Lower back and pelvis', group: '軀幹',
      nhiRegion: 'trunk_back', side: 'mid',
      keywords: ['腰', '閃到腰', '下背', '後腰', '腰椎', '骨盆', 'lower back', 'lumbar'],
      cellulitis: { code: 'L03.312', zh: '背部蜂窩性組織炎', en: 'Cellulitis of back [any part, except buttock]' },
      abscess: { code: 'L02.212', zh: '背部皮膚膿瘍', en: 'Cutaneous abscess of back [any part, except buttock]' },
      orthoProfile: { boneZh: '腰椎（未明示）', boneEn: 'lumbar vertebra', splintCode: null, castCode: null, reductionCode: '64042C', dislocationCode: null },
      icd: {
        abrasion: 'S30.810', contusion: 'S30.0XX',
        lac_wo: 'S31.010', lac_w: 'S31.020', punc_wo: 'S31.030', punc_w: 'S31.040', bite: 'S31.050',
        fb: 'S30.850', fracture: 'S32.009', sprain: 'S33.5XX',
        burn1: 'T21.14X', burn2: 'T21.24X', burn3: 'T21.34X'
      }
    }),
    buttock_r: makePart({
      id: 'buttock_r', name: '右臀部', enName: 'Right buttock', group: '軀幹',
      nhiRegion: 'trunk_back', side: 'right',
      keywords: ['右臀', '屁股', '尾椎', '坐骨', '骨盆', 'buttock'],
      cellulitis: { code: 'L03.317', zh: '臀部蜂窩性組織炎', en: 'Cellulitis of buttock' },
      abscess: { code: 'L02.31', zh: '臀部皮膚膿瘍', en: 'Cutaneous abscess of buttock' },
      orthoProfile: { boneZh: '骨盆', boneEn: 'pelvis', splintCode: null, castCode: null, reductionCode: '64042C', dislocationCode: null },
      icd: {
        abrasion: 'S30.810', contusion: 'S30.0XX',
        lac_wo: 'S31.811', lac_w: 'S31.812', punc_wo: 'S31.813', punc_w: 'S31.814', bite: 'S31.815',
        fb: 'S30.850', fracture: 'S32.89X', sprain: 'S33.5XX',
        burn1: 'T21.14X', burn2: 'T21.24X', burn3: 'T21.34X'
      }
    }),
    buttock_l: makePart({
      id: 'buttock_l', name: '左臀部', enName: 'Left buttock', group: '軀幹',
      nhiRegion: 'trunk_back', side: 'left',
      keywords: ['左臀', '屁股', '尾椎', '坐骨', '骨盆', 'buttock'],
      cellulitis: { code: 'L03.317', zh: '臀部蜂窩性組織炎', en: 'Cellulitis of buttock' },
      abscess: { code: 'L02.31', zh: '臀部皮膚膿瘍', en: 'Cutaneous abscess of buttock' },
      orthoProfile: { boneZh: '骨盆', boneEn: 'pelvis', splintCode: null, castCode: null, reductionCode: '64042C', dislocationCode: null },
      icd: {
        abrasion: 'S30.810', contusion: 'S30.0XX',
        lac_wo: 'S31.821', lac_w: 'S31.822', punc_wo: 'S31.823', punc_w: 'S31.824', bite: 'S31.825',
        fb: 'S30.850', fracture: 'S32.89X', sprain: 'S33.5XX',
        burn1: 'T21.14X', burn2: 'T21.24X', burn3: 'T21.34X'
      }
    }),

    // ── 右／左上肢 (upper_right / upper_left) ────────────────
    shoulder_r: makePart({
      id: 'shoulder_r', name: '右肩部', enName: 'Right shoulder', group: '右上肢',
      nhiRegion: 'upper_right', side: 'right', keywords: ['右肩', '肩膀', '鎖骨', '脫臼', 'shoulder', 'clavicle'],
      cellulitis: { code: 'L03.113', zh: '右上肢蜂窩性組織炎', en: 'Cellulitis of right upper limb' },
      abscess: { code: 'L02.413', zh: '右上肢皮膚膿瘍', en: 'Cutaneous abscess of right upper limb' },
      orthoProfile: { boneZh: '右鎖骨', boneEn: 'right clavicle', splintCode: '95015C', castCode: null, reductionCode: null, dislocationCode: '64074C' },
      icd: Object.assign({ abrasion: 'S40.211', contusion: 'S40.011', fb: 'S40.251', fracture: 'S42.001', sprain: 'S43.401', burn1: 'T22.151', burn2: 'T22.251', burn3: 'T22.351' }, makeOpenWound('S41.0', '1'))
    }),
    shoulder_l: makePart({
      id: 'shoulder_l', name: '左肩部', enName: 'Left shoulder', group: '左上肢',
      nhiRegion: 'upper_left', side: 'left', keywords: ['左肩', '肩膀', '鎖骨', '脫臼', 'shoulder', 'clavicle'],
      cellulitis: { code: 'L03.114', zh: '左上肢蜂窩性組織炎', en: 'Cellulitis of left upper limb' },
      abscess: { code: 'L02.414', zh: '左上肢皮膚膿瘍', en: 'Cutaneous abscess of left upper limb' },
      orthoProfile: { boneZh: '左鎖骨', boneEn: 'left clavicle', splintCode: '95015C', castCode: null, reductionCode: null, dislocationCode: '64074C' },
      icd: Object.assign({ abrasion: 'S40.212', contusion: 'S40.012', fb: 'S40.252', fracture: 'S42.002', sprain: 'S43.402', burn1: 'T22.152', burn2: 'T22.252', burn3: 'T22.352' }, makeOpenWound('S41.0', '2'))
    }),
    upper_arm_r: makePart({
      id: 'upper_arm_r', name: '右上臂', enName: 'Right upper arm', group: '右上肢',
      nhiRegion: 'upper_right', side: 'right', keywords: ['右上臂', '上手臂', '肱骨', 'upper arm', 'humerus'],
      cellulitis: { code: 'L03.113', zh: '右上肢蜂窩性組織炎', en: 'Cellulitis of right upper limb' },
      abscess: { code: 'L02.413', zh: '右上肢皮膚膿瘍', en: 'Cutaneous abscess of right upper limb' },
      orthoProfile: { boneZh: '右肱骨幹', boneEn: 'shaft of right humerus', splintCode: '95015C', castCode: '95003C', reductionCode: '64043C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S40.811', contusion: 'S40.021', fb: 'S40.851', fracture: 'S42.301', sprain: 'S46.811', burn1: 'T22.131', burn2: 'T22.231', burn3: 'T22.331' }, makeOpenWound('S41.1', '1'))
    }),
    upper_arm_l: makePart({
      id: 'upper_arm_l', name: '左上臂', enName: 'Left upper arm', group: '左上肢',
      nhiRegion: 'upper_left', side: 'left', keywords: ['左上臂', '上手臂', '肱骨', 'upper arm', 'humerus'],
      cellulitis: { code: 'L03.114', zh: '左上肢蜂窩性組織炎', en: 'Cellulitis of left upper limb' },
      abscess: { code: 'L02.414', zh: '左上肢皮膚膿瘍', en: 'Cutaneous abscess of left upper limb' },
      orthoProfile: { boneZh: '左肱骨幹', boneEn: 'shaft of left humerus', splintCode: '95015C', castCode: '95003C', reductionCode: '64043C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S40.812', contusion: 'S40.022', fb: 'S40.852', fracture: 'S42.302', sprain: 'S46.812', burn1: 'T22.132', burn2: 'T22.232', burn3: 'T22.332' }, makeOpenWound('S41.1', '2'))
    }),
    elbow_r: makePart({
      id: 'elbow_r', name: '右肘部', enName: 'Right elbow', group: '右上肢',
      nhiRegion: 'upper_right', side: 'right', keywords: ['右肘', '手肘', '脫臼', 'elbow'],
      cellulitis: { code: 'L03.113', zh: '右上肢蜂窩性組織炎', en: 'Cellulitis of right upper limb' },
      abscess: { code: 'L02.413', zh: '右上肢皮膚膿瘍', en: 'Cutaneous abscess of right upper limb' },
      orthoProfile: { boneZh: '右肱骨遠端／肘部', boneEn: 'lower end of right humerus', splintCode: '95015C', castCode: '95003C', reductionCode: '64043C', dislocationCode: '64075C' },
      icd: Object.assign({ abrasion: 'S50.311', contusion: 'S50.01X', fb: 'S50.351', fracture: 'S42.401', sprain: 'S53.401', burn1: 'T22.121', burn2: 'T22.221', burn3: 'T22.321' }, makeOpenWound('S51.0', '1'))
    }),
    elbow_l: makePart({
      id: 'elbow_l', name: '左肘部', enName: 'Left elbow', group: '左上肢',
      nhiRegion: 'upper_left', side: 'left', keywords: ['左肘', '手肘', '脫臼', 'elbow'],
      cellulitis: { code: 'L03.114', zh: '左上肢蜂窩性組織炎', en: 'Cellulitis of left upper limb' },
      abscess: { code: 'L02.414', zh: '左上肢皮膚膿瘍', en: 'Cutaneous abscess of left upper limb' },
      orthoProfile: { boneZh: '左肱骨遠端／肘部', boneEn: 'lower end of left humerus', splintCode: '95015C', castCode: '95003C', reductionCode: '64043C', dislocationCode: '64075C' },
      icd: Object.assign({ abrasion: 'S50.312', contusion: 'S50.02X', fb: 'S50.352', fracture: 'S42.402', sprain: 'S53.402', burn1: 'T22.122', burn2: 'T22.222', burn3: 'T22.322' }, makeOpenWound('S51.0', '2'))
    }),
    forearm_r: makePart({
      id: 'forearm_r', name: '右前臂', enName: 'Right forearm', group: '右上肢',
      nhiRegion: 'upper_right', side: 'right', keywords: ['右前臂', '前臂', '下手臂', '梨田', '撓骨', '橈骨', 'forearm', 'radius'],
      cellulitis: { code: 'L03.113', zh: '右上肢蜂窩性組織炎', en: 'Cellulitis of right upper limb' },
      abscess: { code: 'L02.413', zh: '右上肢皮膚膿瘍', en: 'Cutaneous abscess of right upper limb' },
      orthoProfile: { boneZh: '右橈骨遠端／前臂', boneEn: 'lower end of right radius', splintCode: '95014C', castCode: '95002C', reductionCode: '64044C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S50.811', contusion: 'S50.11X', fb: 'S50.851', fracture: 'S52.501', sprain: 'S56.811', burn1: 'T22.111', burn2: 'T22.211', burn3: 'T22.311' }, makeOpenWound('S51.8', '1'))
    }),
    forearm_l: makePart({
      id: 'forearm_l', name: '左前臂', enName: 'Left forearm', group: '左上肢',
      nhiRegion: 'upper_left', side: 'left', keywords: ['左前臂', '前臂', '下手臂', '梨田', '撓骨', '橈骨', 'forearm', 'radius'],
      cellulitis: { code: 'L03.114', zh: '左上肢蜂窩性組織炎', en: 'Cellulitis of left upper limb' },
      abscess: { code: 'L02.414', zh: '左上肢皮膚膿瘍', en: 'Cutaneous abscess of left upper limb' },
      orthoProfile: { boneZh: '左橈骨遠端／前臂', boneEn: 'lower end of left radius', splintCode: '95014C', castCode: '95002C', reductionCode: '64044C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S50.812', contusion: 'S50.12X', fb: 'S50.852', fracture: 'S52.502', sprain: 'S56.812', burn1: 'T22.112', burn2: 'T22.212', burn3: 'T22.312' }, makeOpenWound('S51.8', '2'))
    }),
    wrist_r: makePart({
      id: 'wrist_r', name: '右手腕', enName: 'Right wrist', group: '右上肢',
      nhiRegion: 'upper_right', zoomView: 'hand_r', side: 'right', keywords: ['右手腕', '手腕', '腕', '舟狀骨', '撐地', 'wrist', 'scaphoid'],
      cellulitis: { code: 'L03.113', zh: '右上肢蜂窩性組織炎', en: 'Cellulitis of right upper limb' },
      abscess: { code: 'L02.511', zh: '右手皮膚膿瘍', en: 'Cutaneous abscess of right hand' },
      orthoProfile: { boneZh: '右舟狀骨／腕骨', boneEn: 'right navicular [scaphoid]', splintCode: '95014C', castCode: '95001C', reductionCode: '64045C', dislocationCode: '64077C' },
      icd: Object.assign({ abrasion: 'S60.811', contusion: 'S60.211', fb: 'S60.851', fracture: 'S62.001', sprain: 'S63.501', burn1: 'T23.171', burn2: 'T23.271', burn3: 'T23.371' }, makeOpenWound('S61.5', '1'))
    }),
    wrist_l: makePart({
      id: 'wrist_l', name: '左手腕', enName: 'Left wrist', group: '左上肢',
      nhiRegion: 'upper_left', zoomView: 'hand_l', side: 'left', keywords: ['左手腕', '手腕', '腕', '舟狀骨', '撐地', 'wrist', 'scaphoid'],
      cellulitis: { code: 'L03.114', zh: '左上肢蜂窩性組織炎', en: 'Cellulitis of left upper limb' },
      abscess: { code: 'L02.512', zh: '左手皮膚膿瘍', en: 'Cutaneous abscess of left hand' },
      orthoProfile: { boneZh: '左舟狀骨／腕骨', boneEn: 'left navicular [scaphoid]', splintCode: '95014C', castCode: '95001C', reductionCode: '64045C', dislocationCode: '64077C' },
      icd: Object.assign({ abrasion: 'S60.812', contusion: 'S60.212', fb: 'S60.852', fracture: 'S62.002', sprain: 'S63.502', burn1: 'T23.172', burn2: 'T23.272', burn3: 'T23.372' }, makeOpenWound('S61.5', '2'))
    }),
    hand_r: makePart({
      id: 'hand_r', name: '右手掌／手背', enName: 'Right hand', group: '右上肢',
      nhiRegion: 'upper_right', zoomView: 'hand_r', side: 'right', keywords: ['右手', '手掌', '手背', '掌骨', '虎口', '狗咬', '貓咬', 'hand', 'palm', 'metacarpal'],
      cellulitis: { code: 'L03.113', zh: '右上肢蜂窩性組織炎', en: 'Cellulitis of right upper limb' },
      abscess: { code: 'L02.511', zh: '右手皮膚膿瘍', en: 'Cutaneous abscess of right hand' },
      orthoProfile: { boneZh: '右第二掌骨（示例）', boneEn: 'right second metacarpal bone', splintCode: '95014C', castCode: '95001C', reductionCode: '64047C', dislocationCode: '64079C' },
      fractureNote: '此處以第二掌骨為例；請依第 1–5 掌骨調整尾碼（如第五掌骨拳擊手骨折）',
      icd: Object.assign({ abrasion: 'S60.511', contusion: 'S60.221', fb: 'S60.551', fracture: 'S62.300', sprain: 'S63.8X1', burn1: 'T23.101', burn2: 'T23.201', burn3: 'T23.301' }, makeOpenWound('S61.4', '1'))
    }),
    hand_l: makePart({
      id: 'hand_l', name: '左手掌／手背', enName: 'Left hand', group: '左上肢',
      nhiRegion: 'upper_left', zoomView: 'hand_l', side: 'left', keywords: ['左手', '手掌', '手背', '掌骨', '虎口', '狗咬', '貓咬', 'hand', 'palm', 'metacarpal'],
      cellulitis: { code: 'L03.114', zh: '左上肢蜂窩性組織炎', en: 'Cellulitis of left upper limb' },
      abscess: { code: 'L02.512', zh: '左手皮膚膿瘍', en: 'Cutaneous abscess of left hand' },
      orthoProfile: { boneZh: '左第二掌骨（示例）', boneEn: 'left second metacarpal bone', splintCode: '95014C', castCode: '95001C', reductionCode: '64047C', dislocationCode: '64079C' },
      fractureNote: '此處以第二掌骨為例；請依第 1–5 掌骨調整尾碼（如第五掌骨拳擊手骨折）',
      icd: Object.assign({ abrasion: 'S60.512', contusion: 'S60.222', fb: 'S60.552', fracture: 'S62.301', sprain: 'S63.8X2', burn1: 'T23.102', burn2: 'T23.202', burn3: 'T23.302' }, makeOpenWound('S61.4', '2'))
    }),
    thumb_r: makePart({
      id: 'thumb_r', name: '右拇指', enName: 'Right thumb', group: '右上肢',
      nhiRegion: 'upper_right', zoomView: 'hand_r', side: 'right', hasNail: true,
      keywords: ['右拇指', '大拇指', '拇指', '吃蘿蔔乾', '拔指甲', 'finger', 'thumb'],
      cellulitis: { code: 'L03.011', zh: '右手指蜂窩性組織炎', en: 'Cellulitis of right finger' },
      abscess: { code: 'L02.511', zh: '右手皮膚膿瘍', en: 'Cutaneous abscess of right hand' },
      orthoProfile: { boneZh: '右拇指指骨', boneEn: 'right thumb', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.311', contusion: 'S60.011', contusion_nail: 'S60.111', fb: 'S60.351',
        lac_wo: 'S61.011', lac_w: 'S61.021', punc_wo: 'S61.031', punc_w: 'S61.041', bite: 'S61.051',
        lac_wo_nail: 'S61.111', lac_w_nail: 'S61.121', punc_wo_nail: 'S61.131', punc_w_nail: 'S61.141', bite_nail: 'S61.151',
        fracture: 'S62.501', sprain: 'S63.601',
        burn1: 'T23.111', burn2: 'T23.211', burn3: 'T23.311'
      }
    }),
    thumb_l: makePart({
      id: 'thumb_l', name: '左拇指', enName: 'Left thumb', group: '左上肢',
      nhiRegion: 'upper_left', zoomView: 'hand_l', side: 'left', hasNail: true,
      keywords: ['左拇指', '大拇指', '拇指', '吃蘿蔔乾', '拔指甲', 'finger', 'thumb'],
      cellulitis: { code: 'L03.012', zh: '左手指蜂窩性組織炎', en: 'Cellulitis of left finger' },
      abscess: { code: 'L02.512', zh: '左手皮膚膿瘍', en: 'Cutaneous abscess of left hand' },
      orthoProfile: { boneZh: '左拇指指骨', boneEn: 'left thumb', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.312', contusion: 'S60.012', contusion_nail: 'S60.112', fb: 'S60.352',
        lac_wo: 'S61.012', lac_w: 'S61.022', punc_wo: 'S61.032', punc_w: 'S61.042', bite: 'S61.052',
        lac_wo_nail: 'S61.112', lac_w_nail: 'S61.122', punc_wo_nail: 'S61.132', punc_w_nail: 'S61.142', bite_nail: 'S61.152',
        fracture: 'S62.502', sprain: 'S63.602',
        burn1: 'T23.112', burn2: 'T23.212', burn3: 'T23.312'
      }
    }),
    index_r: makePart({
      id: 'index_r', name: '右食指', enName: 'Right index finger', group: '右上肢',
      nhiRegion: 'upper_right', zoomView: 'hand_r', side: 'right', hasNail: true,
      keywords: ['右食指', '食指', '切菜', '吃蘿蔔乾', '拔指甲', 'index'],
      cellulitis: { code: 'L03.011', zh: '右手指蜂窩性組織炎', en: 'Cellulitis of right finger' },
      abscess: { code: 'L02.511', zh: '右手皮膚膿瘍', en: 'Cutaneous abscess of right hand' },
      orthoProfile: { boneZh: '右食指指骨', boneEn: 'right index finger phalanx', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.410', contusion: 'S60.021', contusion_nail: 'S60.121', fb: 'S60.450',
        lac_wo: 'S61.210', lac_w: 'S61.220', punc_wo: 'S61.230', punc_w: 'S61.240', bite: 'S61.250',
        lac_wo_nail: 'S61.310', lac_w_nail: 'S61.320', punc_wo_nail: 'S61.330', punc_w_nail: 'S61.340', bite_nail: 'S61.350',
        fracture: 'S62.600', sprain: 'S63.610',
        burn1: 'T23.121', burn2: 'T23.221', burn3: 'T23.321'
      }
    }),
    index_l: makePart({
      id: 'index_l', name: '左食指', enName: 'Left index finger', group: '左上肢',
      nhiRegion: 'upper_left', zoomView: 'hand_l', side: 'left', hasNail: true,
      keywords: ['左食指', '食指', '切菜', '吃蘿蔔乾', '拔指甲', 'index'],
      cellulitis: { code: 'L03.012', zh: '左手指蜂窩性組織炎', en: 'Cellulitis of left finger' },
      abscess: { code: 'L02.512', zh: '左手皮膚膿瘍', en: 'Cutaneous abscess of left hand' },
      orthoProfile: { boneZh: '左食指指骨', boneEn: 'left index finger phalanx', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.411', contusion: 'S60.022', contusion_nail: 'S60.122', fb: 'S60.451',
        lac_wo: 'S61.211', lac_w: 'S61.221', punc_wo: 'S61.231', punc_w: 'S61.241', bite: 'S61.251',
        lac_wo_nail: 'S61.311', lac_w_nail: 'S61.321', punc_wo_nail: 'S61.331', punc_w_nail: 'S61.341', bite_nail: 'S61.351',
        fracture: 'S62.601', sprain: 'S63.611',
        burn1: 'T23.122', burn2: 'T23.222', burn3: 'T23.322'
      }
    }),
    middle_r: makePart({
      id: 'middle_r', name: '右中指', enName: 'Right middle finger', group: '右上肢',
      nhiRegion: 'upper_right', zoomView: 'hand_r', side: 'right', hasNail: true,
      keywords: ['右中指', '中指', '吃蘿蔔乾', '拔指甲', 'middle'],
      cellulitis: { code: 'L03.011', zh: '右手指蜂窩性組織炎', en: 'Cellulitis of right finger' },
      abscess: { code: 'L02.511', zh: '右手皮膚膿瘍', en: 'Cutaneous abscess of right hand' },
      orthoProfile: { boneZh: '右中指指骨', boneEn: 'right middle finger phalanx', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.412', contusion: 'S60.031', contusion_nail: 'S60.131', fb: 'S60.452',
        lac_wo: 'S61.212', lac_w: 'S61.222', punc_wo: 'S61.232', punc_w: 'S61.242', bite: 'S61.252',
        lac_wo_nail: 'S61.312', lac_w_nail: 'S61.322', punc_wo_nail: 'S61.332', punc_w_nail: 'S61.342', bite_nail: 'S61.352',
        fracture: 'S62.602', sprain: 'S63.612',
        burn1: 'T23.121', burn2: 'T23.221', burn3: 'T23.321'
      }
    }),
    middle_l: makePart({
      id: 'middle_l', name: '左中指', enName: 'Left middle finger', group: '左上肢',
      nhiRegion: 'upper_left', zoomView: 'hand_l', side: 'left', hasNail: true,
      keywords: ['左中指', '中指', '吃蘿蔔乾', '拔指甲', 'middle'],
      cellulitis: { code: 'L03.012', zh: '左手指蜂窩性組織炎', en: 'Cellulitis of left finger' },
      abscess: { code: 'L02.512', zh: '左手皮膚膿瘍', en: 'Cutaneous abscess of left hand' },
      orthoProfile: { boneZh: '左中指指骨', boneEn: 'left middle finger phalanx', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.413', contusion: 'S60.032', contusion_nail: 'S60.132', fb: 'S60.453',
        lac_wo: 'S61.213', lac_w: 'S61.223', punc_wo: 'S61.233', punc_w: 'S61.243', bite: 'S61.253',
        lac_wo_nail: 'S61.313', lac_w_nail: 'S61.323', punc_wo_nail: 'S61.333', punc_w_nail: 'S61.343', bite_nail: 'S61.353',
        fracture: 'S62.603', sprain: 'S63.613',
        burn1: 'T23.122', burn2: 'T23.222', burn3: 'T23.322'
      }
    }),
    ring_r: makePart({
      id: 'ring_r', name: '右無名指', enName: 'Right ring finger', group: '右上肢',
      nhiRegion: 'upper_right', zoomView: 'hand_r', side: 'right', hasNail: true,
      keywords: ['右無名指', '無名指', '吃蘿蔔乾', '拔指甲', 'ring'],
      cellulitis: { code: 'L03.011', zh: '右手指蜂窩性組織炎', en: 'Cellulitis of right finger' },
      abscess: { code: 'L02.511', zh: '右手皮膚膿瘍', en: 'Cutaneous abscess of right hand' },
      orthoProfile: { boneZh: '右無名指指骨', boneEn: 'right ring finger phalanx', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.414', contusion: 'S60.041', contusion_nail: 'S60.141', fb: 'S60.454',
        lac_wo: 'S61.214', lac_w: 'S61.224', punc_wo: 'S61.234', punc_w: 'S61.244', bite: 'S61.254',
        lac_wo_nail: 'S61.314', lac_w_nail: 'S61.324', punc_wo_nail: 'S61.334', punc_w_nail: 'S61.344', bite_nail: 'S61.354',
        fracture: 'S62.604', sprain: 'S63.614',
        burn1: 'T23.121', burn2: 'T23.221', burn3: 'T23.321'
      }
    }),
    ring_l: makePart({
      id: 'ring_l', name: '左無名指', enName: 'Left ring finger', group: '左上肢',
      nhiRegion: 'upper_left', zoomView: 'hand_l', side: 'left', hasNail: true,
      keywords: ['左無名指', '無名指', '吃蘿蔔乾', '拔指甲', 'ring'],
      cellulitis: { code: 'L03.012', zh: '左手指蜂窩性組織炎', en: 'Cellulitis of left finger' },
      abscess: { code: 'L02.512', zh: '左手皮膚膿瘍', en: 'Cutaneous abscess of left hand' },
      orthoProfile: { boneZh: '左無名指指骨', boneEn: 'left ring finger phalanx', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.415', contusion: 'S60.042', contusion_nail: 'S60.142', fb: 'S60.455',
        lac_wo: 'S61.215', lac_w: 'S61.225', punc_wo: 'S61.235', punc_w: 'S61.245', bite: 'S61.255',
        lac_wo_nail: 'S61.315', lac_w_nail: 'S61.325', punc_wo_nail: 'S61.335', punc_w_nail: 'S61.345', bite_nail: 'S61.355',
        fracture: 'S62.605', sprain: 'S63.615',
        burn1: 'T23.122', burn2: 'T23.222', burn3: 'T23.322'
      }
    }),
    little_r: makePart({
      id: 'little_r', name: '右小指', enName: 'Right little finger', group: '右上肢',
      nhiRegion: 'upper_right', zoomView: 'hand_r', side: 'right', hasNail: true,
      keywords: ['右小指', '小指', '尾指', '吃蘿蔔乾', '拔指甲', 'little', 'pinky'],
      cellulitis: { code: 'L03.011', zh: '右手指蜂窩性組織炎', en: 'Cellulitis of right finger' },
      abscess: { code: 'L02.511', zh: '右手皮膚膿瘍', en: 'Cutaneous abscess of right hand' },
      orthoProfile: { boneZh: '右小指指骨', boneEn: 'right little finger phalanx', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.416', contusion: 'S60.051', contusion_nail: 'S60.151', fb: 'S60.456',
        lac_wo: 'S61.216', lac_w: 'S61.226', punc_wo: 'S61.236', punc_w: 'S61.246', bite: 'S61.256',
        lac_wo_nail: 'S61.316', lac_w_nail: 'S61.326', punc_wo_nail: 'S61.336', punc_w_nail: 'S61.346', bite_nail: 'S61.356',
        fracture: 'S62.606', sprain: 'S63.616',
        burn1: 'T23.121', burn2: 'T23.221', burn3: 'T23.321'
      }
    }),
    little_l: makePart({
      id: 'little_l', name: '左小指', enName: 'Left little finger', group: '左上肢',
      nhiRegion: 'upper_left', zoomView: 'hand_l', side: 'left', hasNail: true,
      keywords: ['左小指', '小指', '尾指', '吃蘿蔔乾', '拔指甲', 'little', 'pinky'],
      cellulitis: { code: 'L03.012', zh: '左手指蜂窩性組織炎', en: 'Cellulitis of left finger' },
      abscess: { code: 'L02.512', zh: '左手皮膚膿瘍', en: 'Cutaneous abscess of left hand' },
      orthoProfile: { boneZh: '左小指指骨', boneEn: 'left little finger phalanx', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S60.417', contusion: 'S60.052', contusion_nail: 'S60.152', fb: 'S60.457',
        lac_wo: 'S61.217', lac_w: 'S61.227', punc_wo: 'S61.237', punc_w: 'S61.247', bite: 'S61.257',
        lac_wo_nail: 'S61.317', lac_w_nail: 'S61.327', punc_wo_nail: 'S61.337', punc_w_nail: 'S61.347', bite_nail: 'S61.357',
        fracture: 'S62.607', sprain: 'S63.617',
        burn1: 'T23.122', burn2: 'T23.222', burn3: 'T23.322'
      }
    }),

    // ── 右／左下肢 (lower_right / lower_left) ────────────────
    hip_r: makePart({
      id: 'hip_r', name: '右髖部', enName: 'Right hip', group: '右下肢',
      nhiRegion: 'lower_right', side: 'right', keywords: ['右髖', '髖部', '鼠蹊', '股骨頸', 'hip'],
      cellulitis: { code: 'L03.115', zh: '右下肢蜂窩性組織炎', en: 'Cellulitis of right lower limb' },
      abscess: { code: 'L02.415', zh: '右下肢皮膚膿瘍', en: 'Cutaneous abscess of right lower limb' },
      orthoProfile: { boneZh: '右股骨頸', boneEn: 'neck of right femur', splintCode: null, castCode: null, reductionCode: '64041C', dislocationCode: '64073C' },
      icd: Object.assign({ abrasion: 'S70.211', contusion: 'S70.01X', fb: 'S70.251', fracture: 'S72.001', sprain: 'S73.101', burn1: 'T24.191', burn2: 'T24.291', burn3: 'T24.391' }, makeOpenWound('S71.0', '1'))
    }),
    hip_l: makePart({
      id: 'hip_l', name: '左髖部', enName: 'Left hip', group: '左下肢',
      nhiRegion: 'lower_left', side: 'left', keywords: ['左髖', '髖部', '鼠蹊', '股骨頸', 'hip'],
      cellulitis: { code: 'L03.116', zh: '左下肢蜂窩性組織炎', en: 'Cellulitis of left lower limb' },
      abscess: { code: 'L02.416', zh: '左下肢皮膚膿瘍', en: 'Cutaneous abscess of left lower limb' },
      orthoProfile: { boneZh: '左股骨頸', boneEn: 'neck of left femur', splintCode: null, castCode: null, reductionCode: '64041C', dislocationCode: '64073C' },
      icd: Object.assign({ abrasion: 'S70.212', contusion: 'S70.02X', fb: 'S70.252', fracture: 'S72.002', sprain: 'S73.102', burn1: 'T24.192', burn2: 'T24.292', burn3: 'T24.392' }, makeOpenWound('S71.0', '2'))
    }),
    thigh_r: makePart({
      id: 'thigh_r', name: '右大腿', enName: 'Right thigh', group: '右下肢',
      nhiRegion: 'lower_right', side: 'right', keywords: ['右大腿', '大腿', '股骨', 'thigh', 'femur'],
      cellulitis: { code: 'L03.115', zh: '右下肢蜂窩性組織炎', en: 'Cellulitis of right lower limb' },
      abscess: { code: 'L02.415', zh: '右下肢皮膚膿瘍', en: 'Cutaneous abscess of right lower limb' },
      orthoProfile: { boneZh: '右股骨幹', boneEn: 'shaft of right femur', splintCode: '95017C', castCode: '95005C', reductionCode: '64041C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S70.311', contusion: 'S70.11X', fb: 'S70.351', fracture: 'S72.301', sprain: 'S76.811', burn1: 'T24.111', burn2: 'T24.211', burn3: 'T24.311' }, makeOpenWound('S71.1', '1'))
    }),
    thigh_l: makePart({
      id: 'thigh_l', name: '左大腿', enName: 'Left thigh', group: '左下肢',
      nhiRegion: 'lower_left', side: 'left', keywords: ['左大腿', '大腿', '股骨', 'thigh', 'femur'],
      cellulitis: { code: 'L03.116', zh: '左下肢蜂窩性組織炎', en: 'Cellulitis of left lower limb' },
      abscess: { code: 'L02.416', zh: '左下肢皮膚膿瘍', en: 'Cutaneous abscess of left lower limb' },
      orthoProfile: { boneZh: '左股骨幹', boneEn: 'shaft of left femur', splintCode: '95017C', castCode: '95005C', reductionCode: '64041C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S70.312', contusion: 'S70.12X', fb: 'S70.352', fracture: 'S72.302', sprain: 'S76.812', burn1: 'T24.112', burn2: 'T24.212', burn3: 'T24.312' }, makeOpenWound('S71.1', '2'))
    }),
    knee_r: makePart({
      id: 'knee_r', name: '右膝部', enName: 'Right knee', group: '右下肢',
      nhiRegion: 'lower_right', side: 'right', keywords: ['右膝', '膝蓋', '髕骨', 'knee', 'patella'],
      cellulitis: { code: 'L03.115', zh: '右下肢蜂窩性組織炎', en: 'Cellulitis of right lower limb' },
      abscess: { code: 'L02.415', zh: '右下肢皮膚膿瘍', en: 'Cutaneous abscess of right lower limb' },
      orthoProfile: { boneZh: '右髕骨', boneEn: 'right patella', splintCode: '95017C', castCode: '95005C', reductionCode: null, dislocationCode: '64076C' },
      icd: Object.assign({ abrasion: 'S80.211', contusion: 'S80.01X', fb: 'S80.251', fracture: 'S82.001', sprain: 'S83.91X', burn1: 'T24.121', burn2: 'T24.221', burn3: 'T24.321' }, makeOpenWound('S81.0', '1'))
    }),
    knee_l: makePart({
      id: 'knee_l', name: '左膝部', enName: 'Left knee', group: '左下肢',
      nhiRegion: 'lower_left', side: 'left', keywords: ['左膝', '膝蓋', '髕骨', 'knee', 'patella'],
      cellulitis: { code: 'L03.116', zh: '左下肢蜂窩性組織炎', en: 'Cellulitis of left lower limb' },
      abscess: { code: 'L02.416', zh: '左下肢皮膚膿瘍', en: 'Cutaneous abscess of left lower limb' },
      orthoProfile: { boneZh: '左髕骨', boneEn: 'left patella', splintCode: '95017C', castCode: '95005C', reductionCode: null, dislocationCode: '64076C' },
      icd: Object.assign({ abrasion: 'S80.212', contusion: 'S80.02X', fb: 'S80.252', fracture: 'S82.002', sprain: 'S83.92X', burn1: 'T24.122', burn2: 'T24.222', burn3: 'T24.322' }, makeOpenWound('S81.0', '2'))
    }),
    lower_leg_r: makePart({
      id: 'lower_leg_r', name: '右小腿', enName: 'Right lower leg', group: '右下肢',
      nhiRegion: 'lower_right', side: 'right', keywords: ['右小腿', '小腿', '脛骨', '脛前', '小腿肚', 'shin', 'calf', 'tibia'],
      cellulitis: { code: 'L03.115', zh: '右下肢蜂窩性組織炎', en: 'Cellulitis of right lower limb' },
      abscess: { code: 'L02.415', zh: '右下肢皮膚膿瘍', en: 'Cutaneous abscess of right lower limb' },
      orthoProfile: { boneZh: '右脛骨幹', boneEn: 'shaft of right tibia', splintCode: '95017C', castCode: '95005C', reductionCode: '64043C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S80.811', contusion: 'S80.11X', fb: 'S80.851', fracture: 'S82.201', sprain: 'S86.811', burn1: 'T24.131', burn2: 'T24.231', burn3: 'T24.331' }, makeOpenWound('S81.8', '1'))
    }),
    lower_leg_l: makePart({
      id: 'lower_leg_l', name: '左小腿', enName: 'Left lower leg', group: '左下肢',
      nhiRegion: 'lower_left', side: 'left', keywords: ['左小腿', '小腿', '脛骨', '脛前', '小腿肚', 'shin', 'calf', 'tibia'],
      cellulitis: { code: 'L03.116', zh: '左下肢蜂窩性組織炎', en: 'Cellulitis of left lower limb' },
      abscess: { code: 'L02.416', zh: '左下肢皮膚膿瘍', en: 'Cutaneous abscess of left lower limb' },
      orthoProfile: { boneZh: '左脛骨幹', boneEn: 'shaft of left tibia', splintCode: '95017C', castCode: '95005C', reductionCode: '64043C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S80.812', contusion: 'S80.12X', fb: 'S80.852', fracture: 'S82.202', sprain: 'S86.812', burn1: 'T24.132', burn2: 'T24.232', burn3: 'T24.332' }, makeOpenWound('S81.8', '2'))
    }),
    ankle_r: makePart({
      id: 'ankle_r', name: '右腳踝', enName: 'Right ankle', group: '右下肢',
      nhiRegion: 'lower_right', zoomView: 'foot_r', side: 'right', keywords: ['右腳踝', '腳踝', '翻船', '扭到腳', '踝', '外踝', 'ankle'],
      cellulitis: { code: 'L03.115', zh: '右下肢蜂窩性組織炎', en: 'Cellulitis of right lower limb' },
      abscess: { code: 'L02.415', zh: '右下肢皮膚膿瘍', en: 'Cutaneous abscess of right lower limb' },
      orthoProfile: { boneZh: '右腓骨外踝', boneEn: 'lateral malleolus of right fibula', splintCode: '95016C', castCode: '95004C', reductionCode: '64046C', dislocationCode: '64078C' },
      icd: Object.assign({ abrasion: 'S90.511', contusion: 'S90.01X', fb: 'S90.551', fracture: 'S82.61X', sprain: 'S93.401', burn1: 'T25.111', burn2: 'T25.211', burn3: 'T25.311' }, makeOpenWound('S91.0', '1'))
    }),
    ankle_l: makePart({
      id: 'ankle_l', name: '左腳踝', enName: 'Left ankle', group: '左下肢',
      nhiRegion: 'lower_left', zoomView: 'foot_l', side: 'left', keywords: ['左腳踝', '腳踝', '翻船', '扭到腳', '踝', '外踝', 'ankle'],
      cellulitis: { code: 'L03.116', zh: '左下肢蜂窩性組織炎', en: 'Cellulitis of left lower limb' },
      abscess: { code: 'L02.416', zh: '左下肢皮膚膿瘍', en: 'Cutaneous abscess of left lower limb' },
      orthoProfile: { boneZh: '左腓骨外踝', boneEn: 'lateral malleolus of left fibula', splintCode: '95016C', castCode: '95004C', reductionCode: '64046C', dislocationCode: '64078C' },
      icd: Object.assign({ abrasion: 'S90.512', contusion: 'S90.02X', fb: 'S90.552', fracture: 'S82.62X', sprain: 'S93.402', burn1: 'T25.112', burn2: 'T25.212', burn3: 'T25.312' }, makeOpenWound('S91.0', '2'))
    }),
    foot_r: makePart({
      id: 'foot_r', name: '右足部（腳背／腳底）', enName: 'Right foot', group: '右下肢',
      nhiRegion: 'lower_right', zoomView: 'foot_r', side: 'right', keywords: ['右腳', '足部', '腳背', '腳底', '足底', '鐵釘', '蹠骨', 'foot', 'metatarsal'],
      cellulitis: { code: 'L03.115', zh: '右下肢蜂窩性組織炎', en: 'Cellulitis of right lower limb' },
      abscess: { code: 'L02.611', zh: '右足部皮膚膿瘍', en: 'Cutaneous abscess of right foot' },
      orthoProfile: { boneZh: '右蹠骨', boneEn: 'right metatarsal bone(s)', splintCode: '95016C', castCode: '95001C', reductionCode: '64048C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S90.811', contusion: 'S90.31X', fb: 'S90.851', fracture: 'S92.301', sprain: 'S93.601', burn1: 'T25.121', burn2: 'T25.221', burn3: 'T25.321' }, makeOpenWound('S91.3', '1'))
    }),
    foot_l: makePart({
      id: 'foot_l', name: '左足部（腳背／腳底）', enName: 'Left foot', group: '左下肢',
      nhiRegion: 'lower_left', zoomView: 'foot_l', side: 'left', keywords: ['左腳', '足部', '腳背', '腳底', '足底', '鐵釘', '蹠骨', 'foot', 'metatarsal'],
      cellulitis: { code: 'L03.116', zh: '左下肢蜂窩性組織炎', en: 'Cellulitis of left lower limb' },
      abscess: { code: 'L02.612', zh: '左足部皮膚膿瘍', en: 'Cutaneous abscess of left foot' },
      orthoProfile: { boneZh: '左蹠骨', boneEn: 'left metatarsal bone(s)', splintCode: '95016C', castCode: '95001C', reductionCode: '64048C', dislocationCode: null },
      icd: Object.assign({ abrasion: 'S90.812', contusion: 'S90.32X', fb: 'S90.852', fracture: 'S92.302', sprain: 'S93.602', burn1: 'T25.122', burn2: 'T25.222', burn3: 'T25.322' }, makeOpenWound('S91.3', '2'))
    }),
    great_toe_r: makePart({
      id: 'great_toe_r', name: '右大拇趾', enName: 'Right great toe', group: '右下肢',
      nhiRegion: 'lower_right', zoomView: 'foot_r', side: 'right', hasNail: true,
      keywords: ['右大拇趾', '大腳趾', '拇趾', '踢到腳趾', '拔指甲', 'great toe'],
      cellulitis: { code: 'L03.031', zh: '右腳趾蜂窩性組織炎', en: 'Cellulitis of right toe' },
      abscess: { code: 'L02.611', zh: '右足部皮膚膿瘍', en: 'Cutaneous abscess of right foot' },
      orthoProfile: { boneZh: '右大拇趾趾骨', boneEn: 'right great toe', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S90.411', contusion: 'S90.111', contusion_nail: 'S90.211', fb: 'S90.451',
        lac_wo: 'S91.111', lac_w: 'S91.121', punc_wo: 'S91.131', punc_w: 'S91.141', bite: 'S91.151',
        lac_wo_nail: 'S91.211', lac_w_nail: 'S91.221', punc_wo_nail: 'S91.231', punc_w_nail: 'S91.241', bite_nail: 'S91.251',
        fracture: 'S92.401', sprain: 'S93.501',
        burn1: 'T25.131', burn2: 'T25.231', burn3: 'T25.331'
      }
    }),
    great_toe_l: makePart({
      id: 'great_toe_l', name: '左大拇趾', enName: 'Left great toe', group: '左下肢',
      nhiRegion: 'lower_left', zoomView: 'foot_l', side: 'left', hasNail: true,
      keywords: ['左大拇趾', '大腳趾', '拇趾', '踢到腳趾', '拔指甲', 'great toe'],
      cellulitis: { code: 'L03.032', zh: '左腳趾蜂窩性組織炎', en: 'Cellulitis of left toe' },
      abscess: { code: 'L02.612', zh: '左足部皮膚膿瘍', en: 'Cutaneous abscess of left foot' },
      orthoProfile: { boneZh: '左大拇趾趾骨', boneEn: 'left great toe', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S90.412', contusion: 'S90.112', contusion_nail: 'S90.212', fb: 'S90.452',
        lac_wo: 'S91.112', lac_w: 'S91.122', punc_wo: 'S91.132', punc_w: 'S91.142', bite: 'S91.152',
        lac_wo_nail: 'S91.212', lac_w_nail: 'S91.222', punc_wo_nail: 'S91.232', punc_w_nail: 'S91.242', bite_nail: 'S91.252',
        fracture: 'S92.402', sprain: 'S93.502',
        burn1: 'T25.132', burn2: 'T25.232', burn3: 'T25.332'
      }
    }),
    lesser_toe_r: makePart({
      id: 'lesser_toe_r', name: '右第 2–5 腳趾', enName: 'Right lesser toe(s)', group: '右下肢',
      nhiRegion: 'lower_right', zoomView: 'foot_r', side: 'right', hasNail: true,
      keywords: ['右腳趾', '腳趾', '小趾', '踢到腳趾', '拔指甲', 'toe'],
      cellulitis: { code: 'L03.031', zh: '右腳趾蜂窩性組織炎', en: 'Cellulitis of right toe' },
      abscess: { code: 'L02.611', zh: '右足部皮膚膿瘍', en: 'Cutaneous abscess of right foot' },
      orthoProfile: { boneZh: '右第 2–5 腳趾趾骨', boneEn: 'right lesser toe(s)', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S90.414', contusion: 'S90.121', contusion_nail: 'S90.221', fb: 'S90.454',
        lac_wo: 'S91.114', lac_w: 'S91.124', punc_wo: 'S91.134', punc_w: 'S91.144', bite: 'S91.154',
        lac_wo_nail: 'S91.214', lac_w_nail: 'S91.224', punc_wo_nail: 'S91.234', punc_w_nail: 'S91.244', bite_nail: 'S91.254',
        fracture: 'S92.501', sprain: 'S93.504',
        burn1: 'T25.131', burn2: 'T25.231', burn3: 'T25.331'
      }
    }),
    lesser_toe_l: makePart({
      id: 'lesser_toe_l', name: '左第 2–5 腳趾', enName: 'Left lesser toe(s)', group: '左下肢',
      nhiRegion: 'lower_left', zoomView: 'foot_l', side: 'left', hasNail: true,
      keywords: ['左腳趾', '腳趾', '小趾', '踢到腳趾', '拔指甲', 'toe'],
      cellulitis: { code: 'L03.032', zh: '左腳趾蜂窩性組織炎', en: 'Cellulitis of left toe' },
      abscess: { code: 'L02.612', zh: '左足部皮膚膿瘍', en: 'Cutaneous abscess of left foot' },
      orthoProfile: { boneZh: '左第 2–5 腳趾趾骨', boneEn: 'left lesser toe(s)', splintCode: '95013C', castCode: '95001C', reductionCode: '64049C', dislocationCode: '64079C' },
      icd: {
        abrasion: 'S90.415', contusion: 'S90.122', contusion_nail: 'S90.222', fb: 'S90.455',
        lac_wo: 'S91.115', lac_w: 'S91.125', punc_wo: 'S91.135', punc_w: 'S91.145', bite: 'S91.155',
        lac_wo_nail: 'S91.215', lac_w_nail: 'S91.225', punc_wo_nail: 'S91.235', punc_w_nail: 'S91.245', bite_nail: 'S91.255',
        fracture: 'S92.502', sprain: 'S93.505',
        burn1: 'T25.132', burn2: 'T25.232', burn3: 'T25.332'
      }
    })
  };

  global.TRAUMA_DATA = global.TRAUMA_DATA || {};
  global.TRAUMA_DATA.nhiRegions = nhiRegions;
  global.TRAUMA_DATA.bodyParts = bodyParts;
})(window);
