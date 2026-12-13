import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileSitModules,
  loadCompiled,
  mockState,
  resetTestDatabase,
} from './sit/helpers.mjs';

compileSitModules();

const i18nMod = loadCompiled('src/i18n/index.js');
const localeStoreMod = loadCompiled('src/store/localeStore.js');
const api = loadCompiled('src/services/api.js');
const offlineQuiz = loadCompiled('src/services/offlineQuiz.js');
const wordContextUi = loadCompiled('src/utils/wordContextUi.js');
const fsrs = loadCompiled('src/services/fsrs.js');
const secureKeys = loadCompiled('src/services/secureKeys.js');
const modelCap = loadCompiled('src/services/modelCapabilities.js');
const repo = loadCompiled('src/database/repository.js');

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function okModelsRes() {
  return jsonRes({
    models: [
      { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
    ],
  });
}

function useResetStore(lang = 'vi') {
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();
  store.setState({ appLanguage: lang, hydrated: true });
}

async function setupMockKey(key = 'BYOK_B3H_TEST_KEY') {
  mockState.secureStore.clear();
  await secureKeys.saveSecureGeminiKeys([key]);
  await api.ensureGeminiKeysInitialized();
  api.setCustomUserKeys([key]);
  modelCap.invalidateModelCapabilitiesCache();
  api.clearModelCooldownsForTest();
}

test('H1-01: Local-first explainWordInContext & WordContextModal display never expose Vietnamese, CJK, Pinyin, or unverified ASCII as English', async () => {
  await resetTestDatabase();
  useResetStore('en');

  const noEnFallback = i18nMod.translate('en', 'components.wordContextLegacyNoEnglish');

  const legacyRows = [
    {
      id: 'h1_vi_diacritic',
      original_term: 'Băng thông',
      tw_term: '頻寬',
      tw_traditional: '頻寬',
      pinyin: 'pín kuān',
      vi: 'Băng thông',
      category: 'it',
      context_sentence: '我們需要增加頻寬。',
      context_note: 'Nghĩa gốc IT: băng thông mạng',
      scope: 'domain',
      kind: 'term',
      topic: 'work',
      source: 'voice',
    },
    {
      id: 'h1_vi_unaccented',
      original_term: 'Duong pho',
      tw_term: '街道',
      tw_traditional: '街道',
      pinyin: 'jiē dào',
      vi: 'Đường phố',
      category: 'daily',
      context_sentence: '這條街道很安靜。',
      context_note: 'Ghi chú tiếng Việt cũ',
      scope: 'communication',
      kind: 'term',
      topic: 'daily',
      source: 'conversation',
    },
    {
      id: 'h1_cjk_orig',
      original_term: '電腦',
      tw_term: '電腦',
      tw_traditional: '電腦',
      pinyin: 'diàn nǎo',
      vi: 'Máy tính',
      category: 'it',
      context_sentence: '我的電腦壞了。',
      scope: 'communication',
      kind: 'term',
      topic: 'work',
      source: 'ai_chat',
    },
    {
      id: 'h1_ascii_unverified',
      original_term: 'Deploy xong',
      tw_term: '部署好了',
      tw_traditional: '部署好了',
      pinyin: 'bù shǔ hǎo le',
      vi: 'Deploy thành công',
      category: 'it',
      context_sentence: '系統已經部署好了。',
      scope: 'communication',
      kind: 'sentence',
      topic: 'work',
      source: 'conversation',
    },
    {
      id: 'h1_pinyin_orig',
      original_term: 'mǎ lù',
      tw_term: '馬路',
      tw_traditional: '馬路',
      pinyin: 'mǎ lù',
      vi: 'Đường cái',
      category: 'daily',
      context_sentence: '過馬路要小心。',
      scope: 'communication',
      kind: 'term',
      topic: 'daily',
      source: 'selection_lookup',
    },
  ];

  for (const row of legacyRows) {
    await repo.insertVocabulary(row);
  }
  const snapshotBefore = JSON.stringify(await repo.getAllVocabulary());

  // Guarantee zero network calls happen on local-first lookup
  api.setGeminiFetchOverrideForTest(async () => {
    throw new Error('Network must not be called on local-first lookup');
  });

  try {
    for (const row of legacyRows) {
      const resEn = await api.explainWordInContext(
        row.tw_traditional,
        row.context_sentence,
        row.category,
        false,
        'en'
      );

      assert.equal(resEn.is_local, true);
      assert.equal(resEn.word, row.tw_traditional, 'Traditional Chinese headword must remain intact');
      assert.equal(resEn.pinyin, row.pinyin, 'Pinyin must remain intact');
      assert.equal(resEn.example_tw, row.context_sentence);

      // Must NEVER populate English-labeled fields from .vi, CJK, Pinyin, or unverified original_term
      assert.equal(resEn.en_in_context, '');
      assert.equal(resEn.general_meaning, '');
      assert.equal(resEn.general_meaning_en, undefined);
      assert.equal(resEn.example_en, undefined);

      // Real WordContextModal display helper in English mode
      const displayEn = wordContextUi.resolveWordContextDisplay(resEn, 'en', noEnFallback);
      assert.equal(displayEn.isMissingEnglishGloss, true);
      assert.equal(displayEn.unavailableMessage, noEnFallback);
      assert.equal(displayEn.inContextPrimary, '');
      assert.equal(displayEn.inContextSecondary, '');
      assert.equal(displayEn.generalMeaning, '');
      assert.equal(displayEn.exampleMeaning, '');

      // Ensure legacy Vietnamese / CJK text cannot appear under English-mode sections
      const combinedRendered = `${displayEn.inContextPrimary} ${displayEn.unavailableMessage} ${displayEn.generalMeaning} ${displayEn.exampleMeaning}`;
      assert.ok(!combinedRendered.includes(row.vi));
      assert.ok(!combinedRendered.includes(row.tw_traditional));

      // Vietnamese mode preserves local-first Vietnamese explanations cleanly
      const resVi = await api.explainWordInContext(
        row.tw_traditional,
        row.context_sentence,
        row.category,
        false,
        'vi'
      );
      assert.equal(resVi.is_local, true);
      assert.equal(resVi.vi_in_context, row.vi);
      assert.equal(resVi.general_meaning, row.vi);

      const displayVi = wordContextUi.resolveWordContextDisplay(resVi, 'vi', '');
      assert.equal(displayVi.isMissingEnglishGloss, false);
      assert.equal(displayVi.inContextPrimary, row.vi);
      assert.equal(displayVi.inContextSecondary, '');
      assert.equal(displayVi.generalMeaning, row.vi);
    }
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }

  assert.equal(
    JSON.stringify(await repo.getAllVocabulary()),
    snapshotBefore,
    'SQLite vocabulary rows must remain untouched'
  );
});

test('H1-02: Trusted persisted English contracts (suggestion, dialogue, voice/paste sentence) populate local-first English safely', async () => {
  await resetTestDatabase();
  useResetStore('en');
  const noEnFallback = i18nMod.translate('en', 'components.wordContextLegacyNoEnglish');

  const trustedRows = [
    {
      id: 'h1_trusted_suggestion',
      original_term: 'Bandwidth',
      tw_term: '頻寬',
      tw_traditional: '頻寬',
      pinyin: 'pín kuān',
      vi: 'Băng thông',
      category: 'it',
      context_sentence: 'Bandwidth in Taiwan IT field',
      scope: 'domain',
      kind: 'term',
      topic: 'work',
      source: 'suggestion',
    },
    {
      id: 'h1_trusted_dialogue',
      original_term: 'Could we reschedule the meeting?',
      tw_term: '我們可以改期開會嗎？',
      tw_traditional: '我們可以改期開會嗎？',
      pinyin: 'wǒ men kě yǐ gǎi qī kāi huì ma?',
      vi: 'Chúng ta dời lịch họp được không?',
      category: 'work',
      context_sentence: 'Hội thoại: Công sở',
      scope: 'communication',
      kind: 'sentence',
      topic: 'work',
      source: 'dialogue',
    },
    {
      id: 'h1_trusted_voice_sentence',
      original_term: 'I need an iced latte.',
      tw_term: '我要一杯冰拿鐵。',
      tw_traditional: '我要一杯冰拿鐵。',
      pinyin: 'wǒ yào yì bēi bīng ná tiě.',
      vi: 'Tôi cần một ly latte đá.',
      category: 'daily',
      context_sentence: '我要一杯冰拿鐵。',
      scope: 'communication',
      kind: 'sentence',
      topic: 'food',
      source: 'voice',
    },
  ];

  // Even a corrupted suggestion row whose original_term is unaccented Vietnamese must still fail safety checks
  const corruptedTrusted = {
    id: 'h1_corrupted_suggestion',
    original_term: 'Duong pho',
    tw_term: '馬路',
    tw_traditional: '馬路',
    pinyin: 'mǎ lù',
    vi: 'Đường phố',
    category: 'daily',
    context_sentence: '這條馬路很寬。',
    scope: 'domain',
    kind: 'term',
    topic: 'daily',
    source: 'suggestion',
  };

  for (const row of [...trustedRows, corruptedTrusted]) {
    await repo.insertVocabulary(row);
  }

  api.setGeminiFetchOverrideForTest(async () => {
    throw new Error('Unexpected network call on local-first lookup');
  });

  try {
    for (const row of trustedRows) {
      const res = await api.explainWordInContext(
        row.tw_traditional,
        row.context_sentence,
        row.category,
        false,
        'en'
      );
      assert.equal(res.is_local, true);
      assert.equal(res.en_in_context, row.original_term);
      assert.equal(res.general_meaning, row.original_term);
      assert.equal(res.general_meaning_en, row.original_term);

      const display = wordContextUi.resolveWordContextDisplay(res, 'en', noEnFallback);
      assert.equal(display.isMissingEnglishGloss, false);
      assert.equal(display.inContextPrimary, row.original_term);
      assert.equal(display.inContextSecondary, '');
      assert.equal(display.generalMeaning, row.original_term);
    }

    const resCorrupt = await api.explainWordInContext(
      corruptedTrusted.tw_traditional,
      corruptedTrusted.context_sentence,
      'daily',
      false,
      'en'
    );
    assert.equal(resCorrupt.en_in_context, '');
    assert.equal(resCorrupt.general_meaning_en, undefined);
    const displayCorrupt = wordContextUi.resolveWordContextDisplay(resCorrupt, 'en', noEnFallback);
    assert.equal(displayCorrupt.isMissingEnglishGloss, true);
    assert.equal(displayCorrupt.unavailableMessage, noEnFallback);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('H1-03: Deep AI Analysis (forceAI=true) works in English mode for legacy entries without mutating SQLite row', async () => {
  await resetTestDatabase();
  useResetStore('en');
  await setupMockKey('BYOK_B3H_H1_03');

  const legacyRow = {
    id: 'h1_deep_ai_legacy',
    original_term: 'Băng thông',
    tw_term: '頻寬',
    tw_traditional: '頻寬',
    pinyin: 'pín kuān',
    vi: 'Băng thông',
    category: 'it',
    context_sentence: '我們需要升級頻寬。',
    scope: 'domain',
    kind: 'term',
    topic: 'work',
    source: 'voice',
  };
  await repo.insertVocabulary(legacyRow);
  const snapshotBefore = JSON.stringify(await repo.getAllVocabulary());

  let geminiCalled = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/v1beta/models?')) return okModelsRes();
    geminiCalled++;
    return jsonRes({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              word: '頻寬',
              pinyin: 'pín kuān',
              vi_in_context: 'Băng thông mạng',
              en_in_context: 'Network bandwidth capacity',
              general_meaning: 'Bandwidth (data transmission capacity)',
              general_meaning_en: 'Bandwidth (data transmission capacity)',
              example_tw: '這台伺服器的頻寬很大。',
              example_pinyin: 'zhè tái sì fú qì de pín kuān hěn dà.',
              example_en: 'This server has high bandwidth.',
            }),
          }],
        },
      }],
    });
  });

  try {
    const aiRes = await api.explainWordInContext(
      '頻寬',
      '我們需要升級頻寬。',
      'it',
      true,
      'en'
    );
    assert.equal(geminiCalled, 1);
    assert.equal(aiRes.is_local, false);
    assert.equal(aiRes.en_in_context, 'Network bandwidth capacity');
    assert.equal(aiRes.general_meaning_en, 'Bandwidth (data transmission capacity)');

    const display = wordContextUi.resolveWordContextDisplay(
      aiRes,
      'en',
      i18nMod.translate('en', 'components.wordContextLegacyNoEnglish')
    );
    assert.equal(display.isMissingEnglishGloss, false);
    assert.equal(display.inContextPrimary, 'Network bandwidth capacity');
    assert.equal(display.generalMeaning, 'Bandwidth (data transmission capacity)');
    assert.equal(display.exampleMeaning, 'This server has high bandwidth.');

    // Cache isolation check: cached AI result in English is hit when forceAI=false, leaving SQLite vocab untouched
    const cachedHit = await api.explainWordInContext('頻寬', '我們需要升級頻寬。', 'it', false, 'en');
    assert.equal(geminiCalled, 1);
    assert.equal(cachedHit.en_in_context, 'Network bandwidth capacity');
    assert.equal(JSON.stringify(await repo.getAllVocabulary()), snapshotBefore);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('H2-01: isUsableEnglishPrompt rejects unaccented Vietnamese (incl. d/đ, NFD, punctuation, clauses), CJK & Pinyin while keeping valid English words', () => {
  // Negative: unaccented Vietnamese pairs
  const rejectedCases = [
    { original_term: 'Xin chao', tw_traditional: '你好', tw_term: '你好', vi: 'Xin chào' },
    { original_term: 'Duong pho', tw_traditional: '街道', tw_term: '街道', vi: 'Đường phố' },
    { original_term: 'Di dau day?', tw_traditional: '去哪裡？', tw_term: '去哪裡？', vi: 'Đi đâu đấy?' },
    { original_term: '  XIN,   chao!! ', tw_traditional: '你好', tw_term: '你好', vi: 'Xin chào.' },
    { original_term: 'Xin cha\u0300o', tw_traditional: '你好', tw_term: '你好', vi: 'Xin chào' },
    { original_term: 'Khong sao dau', tw_traditional: '沒關係', tw_term: '沒關係', vi: 'Không sao đâu / Không có gì đâu!' },
    { original_term: 'Duoc roi', tw_traditional: '好喔', tw_term: '好喔', vi: 'Được rồi / Đồng ý nhé!' },
    { original_term: 'Băng thông', tw_traditional: '頻寬', tw_term: '頻寬', vi: 'Băng thông' },
    { original_term: '頻寬', tw_traditional: '頻寬', tw_term: '頻寬', vi: 'Băng thông' },
    { original_term: 'pín kuān', tw_traditional: '頻寬', tw_term: '頻寬', pinyin: 'pín kuān', vi: 'Băng thông' },
    { original_term: 'pin kuan', tw_traditional: '頻寬', tw_term: '頻寬', pinyin: 'pín kuān', vi: 'Băng thông' },
    { original_term: '(Offline) 頻寬', tw_traditional: '頻寬', tw_term: '頻寬', vi: 'Băng thông' },
    { original_term: '', tw_traditional: '頻寬', tw_term: '頻寬', vi: 'Băng thông' },
    { original_term: '   ', tw_traditional: '頻寬', tw_term: '頻寬', vi: 'Băng thông' },
    { original_term: '---!!!', tw_traditional: '頻寬', tw_term: '頻寬', vi: 'Băng thông' },
    { original_term: null, tw_traditional: '頻寬', tw_term: '頻寬', vi: 'Băng thông' },
  ];

  for (const item of rejectedCases) {
    assert.equal(
      offlineQuiz.isUsableEnglishPrompt(item),
      false,
      `Expected false for original_term=${JSON.stringify(item.original_term)}, vi=${JSON.stringify(item.vi)}`
    );
  }

  // Positive: valid English (long and short common words) paired with distinct Vietnamese glosses
  const acceptedCases = [
    { original_term: 'bandwidth', tw_traditional: '頻寬', tw_term: '頻寬', vi: 'băng thông' },
    { original_term: 'Go', tw_traditional: '去', tw_term: '去', pinyin: 'qù', vi: 'Đi' },
    { original_term: 'Tea', tw_traditional: '茶', tw_term: '茶', pinyin: 'chá', vi: 'Trà' },
    { original_term: 'Can', tw_traditional: '可以', tw_term: '可以', pinyin: 'kě yǐ', vi: 'Có thể' },
    { original_term: 'Ban', tw_traditional: '禁止', tw_term: '禁止', pinyin: 'jìn zhǐ', vi: 'Cấm' },
    { original_term: 'IT', tw_traditional: '資訊科技', tw_term: '資訊科技', vi: 'Công nghệ thông tin' },
    { original_term: 'Email', tw_traditional: '電子郵件', tw_term: '電子郵件', vi: 'Email / Thư điện tử' },
    { original_term: 'Server', tw_traditional: '伺服器', tw_term: '伺服器', vi: 'Máy chủ (Server)' },
  ];

  for (const item of acceptedCases) {
    assert.equal(
      offlineQuiz.isUsableEnglishPrompt(item),
      true,
      `Expected true for genuine English original_term=${JSON.stringify(item.original_term)}`
    );
  }
});

test('H2-02: English quiz builders reject unaccented Vietnamese prompts while preserving Vietnamese quizzes & FSRS', async () => {
  await resetTestDatabase();
  useResetStore('en');
  await setupMockKey('BYOK_B3H_H2_02');

  const domainPool = [
    {
      id: 'q_en_valid',
      original_term: 'bandwidth',
      tw_term: '頻寬',
      tw_traditional: '頻寬',
      pinyin: 'pín kuān',
      vi: 'băng thông',
      category: 'it',
      context_sentence: 'Need more bandwidth',
      scope: 'domain',
      kind: 'term',
      topic: 'work',
      captured_at: 1000,
    },
    {
      id: 'q_vi_unaccented',
      original_term: 'Duong pho',
      tw_term: '街道',
      tw_traditional: '街道',
      pinyin: 'jiē dào',
      vi: 'Đường phố',
      category: 'daily',
      context_sentence: 'Duong pho Dai Bac',
      scope: 'domain',
      kind: 'term',
      topic: 'daily',
      captured_at: 2000,
    },
    {
      id: 'q_en_short',
      original_term: 'Go',
      tw_term: '去',
      tw_traditional: '去',
      pinyin: 'qù',
      vi: 'Đi',
      category: 'daily',
      context_sentence: 'Go now',
      scope: 'domain',
      kind: 'term',
      topic: 'daily',
      captured_at: 3000,
    },
  ];
  const commPool = [
    {
      id: 'c_vi_unaccented',
      original_term: 'Xin chao',
      tw_term: '你好',
      tw_traditional: '你好',
      pinyin: 'nǐ hǎo',
      vi: 'Xin chào',
      category: 'daily',
      context_sentence: 'Xin chao ban',
      scope: 'communication',
      kind: 'sentence',
      topic: 'greeting',
      captured_at: 4000,
    },
  ];

  for (const row of [...domainPool, ...commPool]) {
    await repo.insertVocabulary(row);
  }
  const snapshotBefore = JSON.stringify(await repo.getAllVocabulary());

  // 1. Offline English domain & communication quizzes
  const offDomEn = await offlineQuiz.buildOfflineDomainQuests(domainPool, domainPool, 'it', undefined, 'en');
  assert.equal(offDomEn.length, 3);
  for (const q of offDomEn) {
    assert.notEqual(q.kind, 'tw_to_vi');
    assert.notEqual(q.kind, 'listen_to_vi');
    assert.ok(!q.question.includes('Duong pho'));
    assert.ok(!q.question.includes('Đường phố'));
    assert.ok(!q.question.includes('băng thông'));
  }
  // Unaccented Vietnamese item MUST fall back to listen_to_tw (never en_to_tw!)
  assert.equal(offDomEn[1].kind, 'listen_to_tw');
  // Valid English 'bandwidth' (index 0, even) & 'Go' (index 2, even) stay eligible for en_to_tw
  assert.equal(offDomEn[0].kind, 'en_to_tw');
  assert.equal(offDomEn[0].prompt_text, 'bandwidth');
  assert.equal(offDomEn[2].kind, 'en_to_tw');
  assert.equal(offDomEn[2].prompt_text, 'Go');

  const offCommEn = await offlineQuiz.buildOfflineCommunicationQuests(commPool, commPool, 'en');
  assert.equal(offCommEn.length, 1);
  assert.ok(['listen_to_tw', 'self_check'].includes(offCommEn[0].kind));
  assert.ok(
    offCommEn[0].kind === 'listen_to_tw'
      ? offCommEn[0].prompt_text === '你好'
      : offCommEn[0].prompt_text === undefined
  );
  assert.ok(!offCommEn[0].question.includes('Xin chao'));
  assert.ok(!offCommEn[0].question.includes('Xin chào'));

  // 2. Mocked Gemini generateQuests + generateSentenceQuests in English mode
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/v1beta/models?')) return okModelsRes();
    return jsonRes({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              items: [
                { i: 0, wrong: ['資料庫', '程式', '介面'] },
                { i: 1, wrong: ['公園', '醫院', '車站'] },
                { i: 2, wrong: ['來', '看', '買'] },
              ],
            }),
          }],
        },
      }],
    });
  });

  try {
    const apiDomEn = await api.generateQuests(domainPool, 'it', 'en');
    assert.equal(apiDomEn.length, 3);
    assert.equal(apiDomEn[0].kind, 'en_to_tw');
    assert.equal(apiDomEn[1].kind, 'listen_to_tw');
    assert.equal(apiDomEn[2].kind, 'en_to_tw');
    for (const q of apiDomEn) {
      assert.notEqual(q.kind, 'tw_to_vi');
      assert.notEqual(q.kind, 'listen_to_vi');
      assert.ok(!q.question.includes('Duong pho'));
      assert.ok(!q.question.includes('Đường phố'));
    }

    const apiSentEn = await api.generateSentenceQuests(commPool, 'en');
    assert.equal(apiSentEn.length, 1);
    assert.equal(apiSentEn[0].kind, 'self_check');
    assert.equal(apiSentEn[0].prompt_text, undefined);

    // 3. Vietnamese mode preserves existing Vietnamese quiz generation
    const offDomVi = await offlineQuiz.buildOfflineDomainQuests(
      [...domainPool, { ...domainPool[0], id: 'q_vi_4', tw_traditional: '伺服器', tw_term: '伺服器', vi: 'Máy chủ', original_term: 'Server' }],
      [...domainPool, { ...domainPool[0], id: 'q_vi_4', tw_traditional: '伺服器', tw_term: '伺服器', vi: 'Máy chủ', original_term: 'Server' }],
      'it',
      undefined,
      'vi'
    );
    assert.ok(offDomVi.some((q) => q.kind === 'tw_to_vi'), 'Vietnamese mode must still offer tw_to_vi');
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }

  // 4. FSRS 4-rating semantics remain unchanged
  const nowDate = new Date(1700000000000);
  const freshState = { vocab_id: 'q_en_valid', stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, next_review: nowDate.getTime() };
  const sAgain = fsrs.scheduleFsrsCard(freshState, false, 'again', nowDate);
  const sHard = fsrs.scheduleFsrsCard(freshState, true, 'hard', nowDate);
  const sGood = fsrs.scheduleFsrsCard(freshState, true, 'good', nowDate);
  const sEasy = fsrs.scheduleFsrsCard(freshState, true, 'easy', nowDate);
  assert.equal(sAgain.intervalDays, 0);
  assert.ok(sAgain.newState.next_review < nowDate.getTime());
  assert.ok(sHard.intervalDays <= sGood.intervalDays);
  assert.ok(sGood.intervalDays < sEasy.intervalDays);

  assert.equal(JSON.stringify(await repo.getAllVocabulary()), snapshotBefore);
});
