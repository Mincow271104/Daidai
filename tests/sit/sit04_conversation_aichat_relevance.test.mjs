import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compileSitModules,
  loadCompiled,
  resetTestDatabase,
  mockState,
} from './helpers.mjs';

compileSitModules();

test('SIT-04: Conversation context TTL/session isolation, register cache split, relevance feedback, Pass 2 & AI Chat communication scope', async () => {
  await resetTestDatabase();
  const repo = loadCompiled('src/database/repository.js');
  const convCtx = loadCompiled('src/services/conversationContext.js');
  const relevance = loadCompiled('src/services/feedbackRelevance.js');
  const api = loadCompiled('src/services/api.js');
  const secureKeys = loadCompiled('src/services/secureKeys.js');

  // Configure synthetic key in SecureStore for mocked Gemini transport
  await secureKeys.saveSecureGeminiKeys(['SYNTHETIC_GEMINI_TEST_KEY_1']);
  await api.ensureGeminiKeysInitialized();

  // Seed phrase corrections in two different fields ('it' vs 'medical')
  await repo.insertPhraseCorrection({
    original_phrase: '部署伺服器',
    native_sample: '上線主機',
    reason: 'IT deploy phrasing',
    field_key: 'it',
  });
  await repo.insertPhraseCorrection({
    original_phrase: '部署伺服器',
    native_sample: '醫院排程',
    reason: 'Medical unrelated',
    field_key: 'medical',
  });

  // Create two sessions and seed active context (<5m) vs stale (>5m) & foreign turns
  const now = Date.now();
  await repo.createOrUpdateConversationSession('sess_A', 'Session A', 1);
  const insertedMsgA1 = await repo.insertConversationMessage({
    session_id: 'sess_A',
    sender: 'me',
    spoken_text: 'Cho tôi triển khai máy chủ thử nghiệm',
    translation_tw: '我要部署測試伺服器',
    translation_vi: 'Tôi muốn triển khai máy chủ thử nghiệm',
    translation_en: 'Deploy test server',
    pinyin: 'wǒ yào bùshǔ cèshì sìfúqì',
    field: 'it',
  });

  const eligibleTurns = convCtx.selectEligibleContextTurns(
    [
      { session_id: 'sess_A', sender: 'me', spoken_text: '我要部署測試伺服器', created_at: now - 30_000 },
      { session_id: 'sess_A', sender: 'partner', spoken_text: 'Old stale turn', created_at: now - 400_000 },
      { session_id: 'sess_B', sender: 'me', spoken_text: 'Foreign session turn', created_at: now - 10_000 },
    ],
    'sess_A',
    '那大杯的呢？',
    now
  );
  assert.equal(eligibleTurns.length, 1);
  assert.equal(eligibleTurns[0].spoken_text, '我要部署測試伺服器');

  // Inspect outbound Pass 1 prompt includes casual register + relevant IT correction (excluding medical)
  const capturedPrompts = [];
  mockState.fetchHandler = async (url, init) => {
    const u = String(url);
    if (!u.includes(':generateContent') && u.includes('/models')) {
      return new Response(
        JSON.stringify({
          models: [
            { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-3.5-flash', supportedGenerationMethods: ['generateContent'] },
          ],
        }),
        { status: 200 }
      );
    }
    const body = JSON.parse(init.body);
    capturedPrompts.push(body?.contents?.[0]?.parts?.[0]?.text || '');
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    spoken_text: 'Còn bản production thì sao?',
                    translation_tw: '那正式環境的伺服器呢？',
                    translation_vi: 'Còn máy chủ bản production thì sao?',
                    translation_en: 'What about production server?',
                    pinyin: 'nà zhèngshì huánjìng de sìfúqì ne?',
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200 }
    );
  };

  const pass1Casual = await api.translateInstantFirstPass(
    'Còn cái đó khi部署伺服器 thì sao?',
    'me',
    'it',
    {
      register: 'casual',
      contextTurns: eligibleTurns,
    }
  );
  assert.equal(pass1Casual.translation_tw, '那正式環境的伺服器呢？');
  assert.ok(capturedPrompts.some((p) => p.includes('上線主機') && !p.includes('醫院排程')));

  // Polite vs Casual cache key isolation & distinct context fingerprints
  const kPolite = convCtx.buildInstantCacheKey({
    sender: 'me',
    fieldKey: 'it',
    normalizedText: 'deploy server',
    register: 'polite',
    contextFingerprint: convCtx.buildContextFingerprint(eligibleTurns),
  });
  const kCasual = convCtx.buildInstantCacheKey({
    sender: 'me',
    fieldKey: 'it',
    normalizedText: 'deploy server',
    register: 'casual',
    contextFingerprint: convCtx.buildContextFingerprint(eligibleTurns),
  });
  assert.notEqual(kPolite, kCasual);

  // Pass 2 update persists even after simulating user switching active session
  await repo.createOrUpdateConversationSession('sess_B', 'Session B', 1);
  await repo.updateConversationMessageAnalysis(insertedMsgA1.id, {
    natural_note: 'Cách nói tự nhiên ở Đài Loan',
    chunks: ['測試機', '上線'],
    terms: [{ original_term: 'Staging', tw_traditional: '測試機', pinyin: 'cè shì jī', vi: 'Máy test' }],
  });
  const sessAMsgs = await repo.getConversationMessages('sess_A');
  assert.equal(sessAMsgs[0].natural_note, 'Cách nói tự nhiên ở Đài Loan');
  assert.deepEqual(sessAMsgs[0].chunks, ['測試機', '上線']);
  assert.equal(sessAMsgs[0].terms[0].tw_traditional, '測試機');

  // AI Chat feedback + phrase_role + saving into communication scope without blocking domain scope
  const chatSess = await repo.createAiChatSession('Hội thoại MRT');
  await repo.insertAiChatMessage({
    id: 'acm_1',
    session_id: chatSess.id,
    role: 'assistant',
    content: 'Bạn nên dùng từ 捷運 nhé',
    tw: '搭捷運怎麼走？',
    pinyin: 'dā jiéyùn zěnme zǒu?',
    vi: 'Đi MRT thế nào?',
    phrase_role: 'recommended',
    created_at: now,
    feedback: -1,
  });
  await repo.insertAiChatFeedback({
    message_id: 'acm_1',
    original_query: 'Đi tàu điện MRT thế nào?',
    bot_response: '坐地鐵',
    user_correction: '搭捷運',
    reason: 'Đài Loan dùng 捷運',
  });
  const rankedChatFb = relevance.rankAiChatFeedbacks('Hỏi đường đi MRT', await repo.getRecentAiChatFeedbacks(10), 4);
  assert.equal(rankedChatFb.length, 1);
  assert.equal(rankedChatFb[0].user_correction, '搭捷運');

  // Same word existing in 'domain' must NOT block saving into 'communication'
  await repo.insertVocabulary({
    original_term: 'Thẻ ngân hàng',
    tw_term: '金融卡',
    tw_traditional: '金融卡',
    pinyin: 'jīn róng kǎ',
    scope: 'domain',
    kind: 'term',
    topic: 'd_finance',
    context_sentence: '金融卡',
  });
  assert.equal(await repo.termExists('Thẻ ngân hàng', 'term', '金融卡', 'communication'), false);
  await repo.insertVocabulary({
    original_term: 'Thẻ ngân hàng',
    tw_term: '金融卡',
    tw_traditional: '金融卡',
    pinyin: 'jīn róng kǎ',
    scope: 'communication',
    kind: 'term',
    topic: 'other',
    context_sentence: '金融卡',
  });
  assert.equal(await repo.termExists('Thẻ ngân hàng', 'term', '金融卡', 'communication'), true);
});
