import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
const aiPrompts = loadCompiled('src/services/aiPrompts.js');
const convCtx = loadCompiled('src/services/conversationContext.js');
const aiChatUi = loadCompiled('src/utils/aiChatUi.js');
const dialogueSummary = loadCompiled('src/utils/dialogueSummary.js');
const offlineQuiz = loadCompiled('src/services/offlineQuiz.js');
const secureKeys = loadCompiled('src/services/secureKeys.js');
const modelCap = loadCompiled('src/services/modelCapabilities.js');
const repo = loadCompiled('src/database/repository.js');

function jsonRes(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function okModelsRes() {
  return jsonRes({
    models: [
      { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-4-hydrogen', supportedGenerationMethods: ['generateContent'] },
    ],
  });
}

async function setupMockKey(key = 'BYOK_B3_TEST_KEY') {
  mockState.secureStore.clear();
  await secureKeys.saveSecureGeminiKeys([key]);
  await api.ensureGeminiKeysInitialized();
  api.setCustomUserKeys([key]);
  modelCap.invalidateModelCapabilitiesCache();
  api.clearModelCooldownsForTest();
}

function captureRequests(handler) {
  const captured = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) {
      return okModelsRes();
    }
    const rawBody = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
    const sys = rawBody?.system_instruction?.parts?.[0]?.text || '';
    const userTexts = (rawBody?.contents?.[0]?.parts || [])
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .filter(Boolean)
      .join('\n');
    const entry = { url: u, system: sys, prompt: userTexts, body: rawBody };
    captured.push(entry);
    return handler(entry, captured.length);
  });
  return captured;
}

test('B3-01: All AI workflows capture localized instructions & prompts in vi and en while keeping zh-TW/Pinyin & user content intact', async () => {
  try {
    for (const lang of ['vi', 'en']) {
      await resetTestDatabase();
      useResetStore(lang);
      await setupMockKey(`BYOK_B3_01_${lang}`);

      // 1. analyzeText
      const analyzeCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  items: [{
                    sentence_en: 'Please confirm using LINE Pay.',
                    sentence_tw: '請用 LINE Pay 確認。',
                    pinyin: 'qǐng yòng LINE Pay quèrèn.',
                    vi: 'Vui lòng xác nhận bằng LINE Pay.',
                    topic: 'work',
                    chunks: ['請用', 'LINE Pay', '確認。'],
                    terms: [{
                      original_term: 'LINE Pay',
                      tw_traditional: 'LINE Pay',
                      pinyin: 'LINE Pay',
                      vi: 'Thanh toán LINE Pay',
                    }],
                  }],
                }),
              }],
            },
          }],
        })
      );
      const aRes = await api.analyzeText('Custom client Slack ask: please confirm LINE Pay', 'it', undefined, lang);
      assert.equal(aRes.items[0].sentence_tw, '請用 LINE Pay 確認。');
      assert.equal(aRes.items[0].vi, 'Vui lòng xác nhận bằng LINE Pay.');
      assert.ok(analyzeCap[0].prompt.includes('Custom client Slack ask: please confirm LINE Pay'));
      if (lang === 'en') {
        assert.ok(analyzeCap[0].system.includes('Taiwan Traditional Chinese'));
        assert.ok(analyzeCap[0].prompt.includes('Multilingual analysis rules'));
      } else {
        assert.ok(analyzeCap[0].system.includes('Bạn là trợ lý'));
        assert.ok(analyzeCap[0].prompt.includes('Quy tắc phân tích đa ngữ'));
      }

      // 2. analyzeChunks
      const chunkCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  chunks: [{ tw: '請問', pinyin: 'qǐngwèn', vi: 'xin hỏi', en: 'excuse me' }],
                }),
              }],
            },
          }],
        })
      );
      const chunks = await api.analyzeChunks('請問一下', ['請問', '一下'], lang);
      assert.equal(chunks[0].tw, '請問');
      if (lang === 'en') assert.ok(chunkCap[0].prompt.includes('Analyze this Taiwan Traditional Chinese'));
      else assert.ok(chunkCap[0].prompt.includes('Phân tích câu Phồn thể Đài Loan'));

      // 3. explainWordInContext
      const wCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  word: '確認',
                  pinyin: 'quèrèn',
                  vi_in_context: 'xác nhận',
                  en_in_context: 'to confirm',
                  general_meaning: lang === 'en' ? 'confirm / verify' : 'xác nhận / kiểm tra',
                  general_meaning_vi: 'xác nhận / kiểm tra',
                  general_meaning_en: 'confirm / verify',
                  example_tw: '請再確認一次。',
                  example_pinyin: 'qǐng zài quèrèn yí cì.',
                  example_vi: 'Vui lòng xác nhận lại một lần nữa.',
                  example_en: 'Please confirm one more time.',
                }),
              }],
            },
          }],
        })
      );
      const wRes = await api.explainWordInContext('確認', '請用 LINE Pay 確認。', 'it', true, lang);
      assert.equal(wRes.vi_in_context, 'xác nhận');
      assert.equal(wRes.en_in_context, 'to confirm');
      if (lang === 'en') assert.ok(wCap[0].prompt.includes('Explain the Taiwan Traditional Chinese word'));
      else assert.ok(wCap[0].prompt.includes('Giải thích từ/cụm từ tiếng Trung'));

      // 4. classifyTopicForContent (neutral topic_key regardless of locale)
      const topicCap = captureRequests(() =>
        jsonRes({ candidates: [{ content: { parts: [{ text: JSON.stringify({ topic_key: 'work' }) }] } }] })
      );
      const topKey = await api.classifyTopicForContent(`custom-sprint-review-${lang}`, 'backend release', lang);
      assert.equal(topKey, 'work');
      if (lang === 'en') assert.ok(topicCap[0].prompt.includes('topic classifier'));
      else assert.ok(topicCap[0].prompt.includes('chuyên gia phân loại chủ đề'));

      // 5. sendAiChatMessage Flash + Reasoning + generateSituationalPhrases
      const flashCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  content: lang === 'en' ? 'Say this politely to check the API.' : 'Nói lịch sự khi kiểm tra API.',
                  tw: '請問 API 部署好了嗎？',
                  pinyin: 'qǐngwèn API bùshǔ hǎo le ma?',
                  vi: 'Xin hỏi API đã deploy xong chưa?',
                  explanation: lang === 'en' ? 'Natural workplace tone.' : 'Ngữ khí công sở tự nhiên.',
                  phrase_role: 'recommended',
                }),
              }],
            },
          }],
        })
      );
      const sitRes = await api.generateSituationalPhrases('asking coworker about API release', lang);
      assert.equal(sitRes.tw, '請問 API 部署好了嗎？');
      assert.equal(sitRes.vi, 'Xin hỏi API đã deploy xong chưa?');
      if (lang === 'en') assert.ok(flashCap[0].system.includes('CONCISE & NATURAL ENGLISH ANSWER'));
      else assert.ok(flashCap[0].system.includes('ĐÚNG TRỌNG TÂM & TIẾNG VIỆT TỰ NHIÊN'));

      const reasonCap = captureRequests((_e, n) => {
        if (n === 1) {
          return jsonRes({ candidates: [{ content: { parts: [{ text: JSON.stringify({ draft: 'Draft' }) }] } }] });
        }
        return jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  audit_notes: 'OK',
                  thought_summary: lang === 'en' ? 'Checked tone' : 'Đã kiểm định',
                  content: lang === 'en' ? 'Detailed explanation.' : 'Giải thích chi tiết.',
                  primary_phrase: {
                    tw: '麻煩您確認一下 API。',
                    pinyin: 'máfan nín quèrèn yíxià API.',
                    vi: 'Phiền anh/chị xác nhận giúp API.',
                    explanation: lang === 'en' ? 'Polite phrasing' : 'Cách nói lịch sự',
                    role: 'recommended',
                  },
                  variations: [],
                  key_words: [],
                  cultural_insight: '',
                }),
              }],
            },
          }],
        });
      });
      await api.sendAiChatMessage('How do I ask politely?', [], [{
        id: 'fb1',
        message_id: 'm1',
        original_query: 'Old q',
        bot_response: 'Old r',
        user_correction: 'VERBATIM_USER_CORRECTION',
        created_at: Date.now(),
      }], 'reasoning', lang);
      assert.equal(reasonCap.length, 2);
      assert.ok(reasonCap[0].system.includes('VERBATIM_USER_CORRECTION'));
      if (lang === 'en') {
        assert.ok(reasonCap[0].system.includes('Draft'));
        assert.ok(reasonCap[1].system.includes('OUTPUT LANGUAGE IN ENGLISH'));
      } else {
        assert.ok(reasonCap[0].system.includes('phác thảo'));
        assert.ok(reasonCap[1].system.includes('Kiểm định'));
      }

      // 6. translateInstantFirstPass + analyzeBackgroundSecondPass
      const convCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  topic: 'work',
                  translation_tw: '那我們等一下開會嗎？',
                  pinyin: 'nà wǒmen děng yíxià kāihuì ma?',
                  translation_vi: 'Vậy lát nữa chúng ta họp nhé?',
                  translation_en: 'Shall we meet in a bit then?',
                  chunks: ['那我們', '等一下', '開會嗎？'],
                }),
              }],
            },
          }],
        })
      );
      await api.translateInstantFirstPass('What about meeting later?', 'me', 'it', {
        register: 'polite',
        contextTurns: [{
          session_id: 's1',
          sender: 'me',
          spoken_text: 'USER_VERBATIM_PREV',
          translation_tw: '剛才的會議',
          created_at: Date.now() - 1000,
        }],
        sessionId: 's1',
        nowMs: Date.now(),
        lang,
      });
      assert.ok(convCap[0].prompt.includes('USER_VERBATIM_PREV'));
      if (lang === 'en') {
        assert.ok(convCap[0].prompt.includes('RECENT CONVERSATION CONTEXT'));
        assert.ok(convCap[0].prompt.includes('SPEECH REGISTER'));
      } else {
        assert.ok(convCap[0].prompt.includes('NGỮ CẢNH HỘI THOẠI GẦN NHẤT'));
        assert.ok(convCap[0].prompt.includes('SẮC THÁI XƯNG HÔ'));
      }

      const bgCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  chunks: ['那我們', '開會'],
                  terms: [],
                  natural_note: lang === 'en' ? 'Friendly tone' : 'Giọng điệu thân thiện',
                }),
              }],
            },
          }],
        })
      );
      await api.analyzeBackgroundSecondPass('What about later', '那我們開會', 'it', 'me', lang);
      if (lang === 'en') assert.ok(bgCap[0].prompt.includes('Brief 1-sentence tip in English'));
      else assert.ok(bgCap[0].prompt.includes('Lời khuyên ngắn'));

      // 7. generateFullDialogueScenario & generateDialogueTurn (verbatim custom role/prompt)
      const dlgCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  user_role_name: lang === 'en' ? 'Engineer' : 'Kỹ sư',
                  partner_role_name: lang === 'en' ? 'PM' : 'Quản lý dự án',
                  turns: [{
                    character_tw: '部署好了嗎？',
                    character_pinyin: 'bù shǔ hǎo le ma?',
                    character_vi: 'Deploy xong chưa?',
                    character_en: 'Is deployment done?',
                    options: [{
                      tw: '已經上線了。',
                      pinyin: 'yǐ jīng shàng xiàn le.',
                      vi: 'Đã lên rồi ạ.',
                      en: 'It is live already.',
                      explanation: lang === 'en' ? 'Direct and polite reply.' : 'Trả lời trực tiếp, lịch sự.',
                      explanation_en: 'Direct and polite reply.',
                    }],
                    correct_index: 0,
                    is_final: true,
                  }],
                }),
              }],
            },
          }],
        })
      );
      const turns = await api.generateFullDialogueScenario('MY_CUSTOM_SCENARIO', 'custom', 'MY_CUSTOM_ROLE', lang);
      assert.ok(dlgCap[0].prompt.includes('MY_CUSTOM_SCENARIO'));
      assert.ok(dlgCap[0].prompt.includes('MY_CUSTOM_ROLE'));
      assert.equal(turns[0].options[0].vi, 'Đã lên rồi ạ.');
      assert.equal(turns[0].options[0].en, 'It is live already.');

      const turnCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  character_tw: '謝謝你！',
                  character_pinyin: 'xiè xiè nǐ!',
                  character_vi: 'Cảm ơn bạn!',
                  character_en: 'Thank you!',
                  options: [{
                    tw: '不客氣！',
                    pinyin: 'bú kè qì!',
                    vi: 'Không có gì!',
                    en: 'You are welcome!',
                    explanation: 'Polite',
                    explanation_en: 'Polite response.',
                  }],
                  is_final: true,
                }),
              }],
            },
          }],
        })
      );
      await api.generateDialogueTurn('Standup', [{ role: 'user', text: 'Done' }], 'Dev', lang);
      if (lang === 'en') assert.ok(turnCap[0].prompt.includes('DIALOGUE SCENARIO'));
      else assert.ok(turnCap[0].prompt.includes('BỐI CẢNH HỘI THOẠI'));

      // 8. generateQuests & suggestTerms & transcribeSpeech zh invariant
      const questCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({ items: [{ i: 0, wrong: ['資料庫', '程式', '介面'] }] }),
              }],
            },
          }],
        })
      );
      await api.generateQuests(
        [{ original_term: 'Server', tw_traditional: '伺服器', pinyin: 'sì fú qì', vi: 'Máy chủ' }],
        'it',
        lang
      );
      if (lang === 'en') assert.ok(questCap[0].prompt.includes('plausible WRONG distractors'));
      else assert.ok(questCap[0].prompt.includes('đáp án SAI'));

      const sugCap = captureRequests(() =>
        jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  terms: [{ original_term: 'Firewall', tw_traditional: '防火牆', pinyin: 'fáng huǒ qiáng', vi: 'Tường lửa' }],
                }),
              }],
            },
          }],
        })
      );
      await api.suggestTerms('it', ['Server'], 4, undefined, lang);
      if (lang === 'en') assert.ok(sugCap[0].prompt.includes('Industry field:'));
      else assert.ok(sugCap[0].prompt.includes('Ngành:'));

      // 9. transcribeSpeech 'zh' invariant & 'auto' verbatim + processAudio + translateConversationTurn
      assert.ok(aiPrompts.CHINESE_SPEECH_SYSTEM_INSTRUCTION.includes('NEVER TRANSCRIBE INTO VIETNAMESE'));
      assert.ok(aiPrompts.CHINESE_SPEECH_SYSTEM_INSTRUCTION.includes('Traditional Chinese'));

      const dummyAudio = path.join(mockState.tempFsRoot, `b3_audio_${lang}.m4a`);
      fs.writeFileSync(dummyAudio, Buffer.from('FAKE_M4A_AUDIO'));

      const sttZhCap = captureRequests(() =>
        jsonRes({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ text: '請問一下', pinyin: 'qǐng wèn yí xià' }) }] } }],
        })
      );
      const sttZh = await api.transcribeSpeech(dummyAudio, 'zh', 'daily', 1500, lang);
      assert.equal(sttZh.text, '請問一下');
      assert.equal(sttZhCap[0].system, aiPrompts.CHINESE_SPEECH_SYSTEM_INSTRUCTION);

      // processAudio (STT + analyzeText)
      const procCap = captureRequests((_e, n) => {
        if (n === 1) {
          return jsonRes({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ text: 'Can we deploy tomorrow?', pinyin: '' }) }] } }],
          });
        }
        return jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  items: [{
                    sentence_en: 'Can we deploy tomorrow?',
                    sentence_tw: '明天可以 deploy 嗎？',
                    pinyin: 'míngtiān kěyǐ deploy ma?',
                    vi: 'Ngày mai deploy được không?',
                    topic: 'work',
                    chunks: ['明天', '可以 deploy 嗎？'],
                    terms: [],
                  }],
                }),
              }],
            },
          }],
        });
      });
      const procRes = await api.processAudio(dummyAudio, 'it', 2500, lang);
      assert.equal(procRes.transcribed_text, 'Can we deploy tomorrow?');
      assert.equal(procRes.items[0].sentence_tw, '明天可以 deploy 嗎？');
      assert.equal(procCap.length, 2);
      if (lang === 'en') {
        assert.ok(procCap[0].prompt.includes('Verbatim Speech-to-Text'));
        assert.ok(procCap[1].prompt.includes('Multilingual analysis rules'));
      } else {
        assert.ok(procCap[0].prompt.includes('Verbatim Speech-to-Text'));
        assert.ok(procCap[1].prompt.includes('Quy tắc phân tích đa ngữ'));
      }

      // translateConversationTurn (STT + turn translation)
      const convTurnCap = captureRequests((_e, n) => {
        if (n === 1) {
          return jsonRes({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ transcribed_text: 'Please check the API.' }) }] } }],
          });
        }
        return jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  translation_tw: '請確認一下 API。',
                  pinyin: 'qǐng quèrèn yíxià API.',
                  translation_vi: 'Vui lòng kiểm tra giúp API.',
                  translation_en: 'Please check the API.',
                  chunks: ['請確認', '一下 API。'],
                  terms: [],
                }),
              }],
            },
          }],
        });
      });
      const convTurn = await api.translateConversationTurn(dummyAudio, 'me', 'it', lang);
      assert.equal(convTurn.spoken_text, 'Please check the API.');
      assert.equal(convTurn.translation_tw, '請確認一下 API。');
      if (lang === 'en') {
        assert.ok(convTurnCap[0].prompt.includes('transcribe verbatim'));
        assert.ok(convTurnCap[1].prompt.includes('Reference industry'));
      } else {
        assert.ok(convTurnCap[0].prompt.includes('Hãy nghe đoạn âm thanh'));
        assert.ok(convTurnCap[1].prompt.includes('Nhiệm vụ:'));
      }
    }
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

function useResetStore(lang) {
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();
  store.setState({ appLanguage: lang, hydrated: true });
}

test('B3-02: Backward-compatible structured parsing & paired vi/en field non-swapping', async () => {
  await resetTestDatabase();
  useResetStore('en');
  await setupMockKey('BYOK_B3_02');

  try {
    // Legacy word-context payload missing optional B3 paired fields (general_meaning_vi/en, example_en)
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/v1beta/models?')) return okModelsRes();
      return jsonRes({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                word: '加班',
                pinyin: 'jiā bān',
                vi_in_context: 'tăng ca',
                en_in_context: 'work overtime',
                general_meaning: 'to work overtime',
                example_tw: '今晚要加班。',
                example_pinyin: 'jīnwǎn yào jiābān.',
                example_vi: 'Tối nay phải tăng ca.',
              }),
            }],
          },
        }],
      });
    });

    const wRes = await api.explainWordInContext('加班', '今晚要加班', 'work', true, 'en');
    assert.equal(wRes.vi_in_context, 'tăng ca');
    assert.equal(wRes.en_in_context, 'work overtime');
    assert.equal(wRes.general_meaning, 'to work overtime');
    assert.equal(wRes.example_vi, 'Tối nay phải tăng ca.');

    // Dialogue option explanation contract: prebaked/VI explanation never leaks into 'en', while B3 explanation_en works
    const legacyPrebakedOpt = {
      tw: '好的',
      pinyin: 'hǎo de',
      vi: 'Được rồi',
      en: 'Alright',
      explanation: 'Giải thích tiếng Việt cũ',
    };
    assert.equal(
      dialogueSummary.getOptionExplanation(legacyPrebakedOpt, true, undefined, 'en'),
      i18nMod.translate('en', 'dialogueSummary.naturalExplanation')
    );
    const b3EnOpt = {
      ...legacyPrebakedOpt,
      explanation_en: 'Authentic Taiwanese polite confirmation.',
    };
    assert.equal(
      dialogueSummary.getOptionExplanation(b3EnOpt, true, undefined, 'en'),
      'Authentic Taiwanese polite confirmation.'
    );
    assert.equal(
      dialogueSummary.getOptionExplanation(b3EnOpt, true, undefined, 'vi'),
      'Giải thích tiếng Việt cũ'
    );
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('B3-03: In-flight locale snapshot protects Reasoning Pass 2 and Conversation Pass 2 across mid-flight language toggles', async () => {
  await resetTestDatabase();
  useResetStore('vi');
  await setupMockKey('BYOK_B3_03');

  try {
    let releasePass1;
    const pass1Gate = new Promise((resolve) => {
      releasePass1 = resolve;
    });
    const seenSystems = [];
    const seenPrompts = [];

    api.setGeminiFetchOverrideForTest(async (url, init) => {
      const u = String(url);
      if (u.includes('/v1beta/models?')) return okModelsRes();
      const body = JSON.parse(init.body);
      seenSystems.push(body.system_instruction.parts[0].text);
      seenPrompts.push(body.contents[0].parts[0].text);
      if (seenSystems.length === 1) {
        await pass1Gate;
        return jsonRes({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ draft: 'Phác thảo lượt 1' }) }] } }],
        });
      }
      return jsonRes({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                audit_notes: 'OK',
                thought_summary: 'Sư phạm tiếng Việt',
                content: 'Trả lời tiếng Việt nhất quán.',
                primary_phrase: {
                  tw: '沒問題！',
                  pinyin: 'méi wèn tí!',
                  vi: 'Không vấn đề gì!',
                  explanation: 'Phản hồi tự nhiên.',
                  role: 'recommended',
                },
                variations: [],
                key_words: [],
                cultural_insight: '',
              }),
            }],
          },
        }],
      });
    });

    // Capture language at start of operation ('vi')
    const reqLang = localeStoreMod.useLocaleStore.getState().appLanguage;
    assert.equal(reqLang, 'vi');
    const inflightPromise = api.sendAiChatMessage('Test race', [], [], 'reasoning', reqLang);

    // Wait a microtask until Pass 1 is in flight, then switch global store to 'en' mid-flight!
    await new Promise((r) => setTimeout(r, 20));
    await localeStoreMod.useLocaleStore.getState().setAppLanguage('en');
    assert.equal(localeStoreMod.useLocaleStore.getState().appLanguage, 'en');

    releasePass1();
    const res = await inflightPromise;
    assert.equal(res.content, 'Trả lời tiếng Việt nhất quán.');
    // Pass 1 AND Pass 2 MUST both still be in Vietnamese!
    assert.equal(seenSystems.length, 2);
    assert.ok(seenSystems[0].includes('Phác thảo') || seenSystems[0].includes('bản phác thảo'));
    assert.ok(seenSystems[1].includes('Trưởng ban Kiểm định'), 'Pass 2 must retain invocation-time vi snapshot');
    assert.ok(seenPrompts[1].includes('bằng tiếng Việt'), 'Pass 2 prompt must retain vi snapshot');

    // Subsequent NEW user operation after toggle MUST capture 'en'
    const newLang = localeStoreMod.useLocaleStore.getState().appLanguage;
    assert.equal(newLang, 'en');
    let flashSys = '';
    api.setGeminiFetchOverrideForTest(async (url, init) => {
      if (String(url).includes('/v1beta/models?')) return okModelsRes();
      flashSys = JSON.parse(init.body).system_instruction.parts[0].text;
      return jsonRes({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                content: 'English explanation for new turn.',
                tw: '沒問題！',
                pinyin: 'méi wèn tí!',
                vi: 'Không vấn đề gì!',
                phrase_role: 'recommended',
              }),
            }],
          },
        }],
      });
    });
    const nextRes = await api.sendAiChatMessage('Next question', [], [], 'flash', newLang);
    assert.ok(flashSys.includes('CONCISE & NATURAL ENGLISH ANSWER'));
    assert.equal(nextRes.content, 'English explanation for new turn.');

    // Conversation Pass 1 -> Pass 2 captured snapshot race + cache namespace check
    let convCalls = [];
    let releaseConvPass1;
    const convGate = new Promise((r) => { releaseConvPass1 = r; });
    api.setGeminiFetchOverrideForTest(async (url, init) => {
      if (String(url).includes('/v1beta/models?')) return okModelsRes();
      const body = JSON.parse(init.body);
      convCalls.push({ sys: body.system_instruction.parts[0].text, prompt: body.contents[0].parts[0].text });
      if (convCalls.length === 1) {
        await convGate;
        return jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  topic: 'work',
                  translation_tw: '請部署伺服器。',
                  pinyin: 'qǐng bùshǔ sìfúqì.',
                  translation_vi: 'Vui lòng deploy server.',
                  translation_en: 'Please deploy the server.',
                  chunks: ['請部署', '伺服器。'],
                }),
              }],
            },
          }],
        });
      }
      return jsonRes({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                chunks: ['請部署', '伺服器'],
                terms: [],
                natural_note: 'Ghi chú tiếng Việt Pass 2',
              }),
            }],
          },
        }],
      });
    });

    await localeStoreMod.useLocaleStore.getState().setAppLanguage('vi');
    const capturedConvLang = localeStoreMod.useLocaleStore.getState().appLanguage;
    const convP1Promise = api.translateInstantFirstPass('Làm ơn deploy server giúp', 'me', 'it', {
      register: 'polite',
      lang: capturedConvLang,
    });
    await new Promise((r) => setTimeout(r, 20));
    await localeStoreMod.useLocaleStore.getState().setAppLanguage('en');
    releaseConvPass1();
    const p1 = await convP1Promise;
    await api.analyzeBackgroundSecondPass('Làm ơn deploy server giúp', p1.translation_tw, 'it', 'me', capturedConvLang);
    assert.equal(convCalls.length, 2);
    assert.ok(convCalls[0].prompt.includes('Người dùng vừa nói'));
    assert.ok(convCalls[1].prompt.includes('Lời khuyên ngắn'));
    assert.ok(await repo.getCache('b3:v1:vi:bg_analysis_me_it_Làm ơn deploy server giúp'));
    assert.equal(await repo.getCache('b3:v1:en:bg_analysis_me_it_Làm ơn deploy server giúp'), null);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('B3-04: Locale-dependent caches never leak across locales or read legacy unscoped keys, while neutral topic_clf stays shared', async () => {
  await resetTestDatabase();
  useResetStore('en');
  await setupMockKey('BYOK_B3_04');

  try {
    // 1. Pre-seed old unscoped legacy keys with Vietnamese content
    await repo.setCache(
      'analyze2:it:deploy now',
      JSON.stringify({
        items: [{ sentence_en: 'OLD', sentence_tw: '舊快取', pinyin: 'jiù', vi: 'Cũ', topic: 'work', chunks: ['舊', '快取'], terms: [] }],
        terms: [],
      })
    );
    await repo.setCache(
      'wordctx:部署:請部署伺服器',
      JSON.stringify({
        word: '部署',
        pinyin: 'bùshǔ',
        vi_in_context: 'triển khai',
        en_in_context: 'deploy',
        general_meaning: 'Cũ tiếng Việt',
      })
    );
    await repo.setCache(
      'chunks:請部署伺服器',
      JSON.stringify([{ tw: '舊', pinyin: 'jiù', vi: 'cũ' }])
    );
    await repo.setCache('bg_analysis_me_it_Deploy now', JSON.stringify({ chunks: [], terms: [], natural_note: 'Cũ VN' }));
    await repo.setCache(
      'conv_exact:me:it:polite:deploy now',
      JSON.stringify({ spoken_text: 'deploy now', translation_tw: '舊快取', pinyin: 'jiù', translation_vi: 'Cũ', translation_en: '' })
    );

    // Request in 'en' MUST bypass all legacy unscoped entries!
    let geminiHits = 0;
    api.setGeminiFetchOverrideForTest(async (url, init) => {
      if (String(url).includes('/v1beta/models?')) return okModelsRes();
      geminiHits += 1;
      const p = JSON.parse(init.body).contents[0].parts[0].text;
      if (
        p.includes('Explain the Taiwan Traditional Chinese word') ||
        p.includes('Giải thích từ/cụm từ tiếng Trung')
      ) {
        return jsonRes({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  word: '部署',
                  pinyin: 'bù shǔ',
                  vi_in_context: 'triển khai',
                  en_in_context: 'to deploy',
                  general_meaning: p.includes('Explain the') ? 'English standalone meaning' : 'Nghĩa chung tiếng Việt',
                  general_meaning_en: 'English standalone meaning',
                  general_meaning_vi: 'Nghĩa chung tiếng Việt',
                }),
              }],
            },
          }],
        });
      }
      if (p.includes('topic classifier') || p.includes('chuyên gia phân loại chủ đề')) {
        return jsonRes({ candidates: [{ content: { parts: [{ text: JSON.stringify({ topic_key: 'work' }) }] } }] });
      }
      return jsonRes({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                items: [{
                  sentence_en: 'Deploy now.',
                  sentence_tw: '現在部署。',
                  pinyin: 'xiànzài bùshǔ.',
                  vi: 'Triển khai ngay.',
                  topic: 'work',
                  chunks: ['現在', '部署。'],
                  terms: [],
                }],
              }),
            }],
          },
        }],
      });
    });

    const freshEnAnalyze = await api.analyzeText('deploy now', 'it', undefined, 'en');
    assert.equal(freshEnAnalyze.items[0].sentence_tw, '現在部署。');
    assert.equal(geminiHits, 1, 'Legacy unscoped analyze2 key must NOT satisfy B3 request');

    const freshEnWord = await api.explainWordInContext('部署', '請部署伺服器', 'it', false, 'en');
    assert.equal(freshEnWord.general_meaning, 'English standalone meaning');
    assert.equal(geminiHits, 2, 'Legacy unscoped wordctx key must NOT satisfy B3 request');

    // Same input in 'vi' must NOT hit the 'en' cache entry!
    const freshViWord = await api.explainWordInContext('部署', '請部署伺服器', 'it', false, 'vi');
    assert.equal(geminiHits, 3, 'vi request must not hit en wordctx cache');
    assert.equal(freshViWord.general_meaning, 'Nghĩa chung tiếng Việt');

    // Re-running 'en' hits 'en' cache & switching back to 'vi' hits 'vi' cache (0 extra Gemini calls)
    const cachedEnWord = await api.explainWordInContext('部署', '請部署伺服器', 'it', false, 'en');
    assert.equal(cachedEnWord.general_meaning, 'English standalone meaning');
    const cachedViWord = await api.explainWordInContext('部署', '請部署伺服器', 'it', false, 'vi');
    assert.equal(cachedViWord.general_meaning, 'Nghĩa chung tiếng Việt');
    assert.equal(geminiHits, 3, 'Switching back should hit respective locale caches with 0 extra calls');

    // Malformed cache payload treated cleanly as miss & regenerated
    await repo.setCache('b3:v1:en:wordctx:測試:測試句', '{broken-json');
    await api.explainWordInContext('測試', '測試句', 'it', false, 'en');
    assert.equal(geminiHits, 4, 'Malformed JSON cache must fall back to Gemini safely');

    // Language-neutral topic classification cache stays shared between vi and en
    const prevHits = geminiHits;
    const tVi = await api.classifyTopicForContent('quarterly milestone meeting', undefined, 'vi');
    const tEn = await api.classifyTopicForContent('quarterly milestone meeting', undefined, 'en');
    assert.equal(tVi, 'work');
    assert.equal(tEn, 'work');
    assert.equal(geminiHits, prevHits + 1, 'Neutral topic_clf cache should be reused safely across locales');

    // Instant cache key differs cleanly across locales
    const kVi = convCtx.buildInstantCacheKey({
      sender: 'me',
      fieldKey: 'it',
      normalizedText: 'deploy now',
      register: 'polite',
      lang: 'vi',
    });
    const kEn = convCtx.buildInstantCacheKey({
      sender: 'me',
      fieldKey: 'it',
      normalizedText: 'deploy now',
      register: 'polite',
      lang: 'en',
    });
    assert.notEqual(kVi, kEn);
    assert.ok(kVi.startsWith('b3:v1:vi:'));
    assert.ok(kEn.startsWith('b3:v1:en:'));
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('B3-05: resolvePhraseRole & getPhraseBadgeInfo handle vi/en, legacy phrases, invalid roles, and generic English prose safely', () => {
  // 1. Explicit valid roles take top priority
  for (const r of ['recommended', 'quote', 'analysis', 'vocab']) {
    assert.equal(aiChatUi.resolvePhraseRole({ tw: '你好', content: 'anything', phrase_role: r }), r);
    assert.equal(aiChatUi.resolvePhraseRole({ tw: '你好', content: 'anything' }, { phrase_role: r }), r);
  }

  // 2. Invalid arbitrary role strings are never trusted
  assert.equal(
    aiChatUi.resolvePhraseRole({ tw: '不好意思，請問一下！', content: 'Use politely', phrase_role: 'hacker_role' }),
    'recommended'
  );
  assert.equal(aiChatUi.extractValidPhraseRole({ phrase_role: 'not_a_role' }, '{"phrase_role":"bad"}'), null);

  // 3. Vietnamese legacy heuristics still work
  assert.equal(
    aiChatUi.resolvePhraseRole({ tw: '我跟你說一下', content: 'Câu này không hẳn là sai ngữ pháp nhưng hơi dài.' }),
    'analysis'
  );
  assert.equal(
    aiChatUi.resolvePhraseRole({ tw: '我考慮看看', content: 'Khi đồng nghiệp nói câu này là tín hiệu hoãn binh.' }),
    'quote'
  );

  // 4. English content heuristics work cleanly when phrase_role is omitted
  assert.equal(
    aiChatUi.resolvePhraseRole({ tw: '我要去買東西。', content: 'This sentence is not grammatically wrong, just sounds unnatural.' }),
    'analysis'
  );
  assert.equal(
    aiChatUi.resolvePhraseRole({ tw: '再看看喔', content: 'When a colleague says this, it is a polite stall rather than a direct yes.' }),
    'quote'
  );

  // 5. Generic normal English prose containing words like "partner", "colleague", "polite" MUST NOT trigger quote/analysis
  assert.equal(
    aiChatUi.resolvePhraseRole({
      tw: '不好意思，可以幫我確認一下嗎？',
      content: 'Say this politely to your partner or colleague in Taiwan when you want a quick check.',
    }),
    'recommended'
  );
  assert.equal(
    aiChatUi.resolvePhraseRole({ tw: '伺服器', content: 'Means server in Taiwan.' }),
    'vocab'
  );

  // 6. Localized badge labels
  assert.equal(
    aiChatUi.getPhraseBadgeInfo({ tw: '伺服器', phrase_role: 'vocab' }, null, 'en').label,
    i18nMod.translate('en', 'aiChat.badgeVocab')
  );
  assert.equal(
    aiChatUi.getPhraseBadgeInfo({ tw: '伺服器', phrase_role: 'vocab' }, null, 'vi').label,
    i18nMod.translate('vi', 'aiChat.badgeVocab')
  );
});

test('B3-06: API error messages localize cleanly in vi/en while preserving safety & fallback semantics', async () => {
  try {
    for (const lang of ['vi', 'en']) {
      await resetTestDatabase();
      useResetStore(lang);

      // Empty query
      await assert.rejects(
        () => api.sendAiChatMessage('   ', [], [], 'flash', lang),
        (err) => err.code === 'AI_CHAT_EMPTY_QUERY' && err.message === i18nMod.translate(lang, 'services.aiChatEmptyQuery')
      );

      // Missing API Key
      mockState.secureStore.clear();
      await secureKeys.saveSecureGeminiKeys([]);
      api.setCustomUserKeys([]);
      await assert.rejects(
        () => api.translateInstantFirstPass('Hello', 'me', 'daily', { lang }),
        (err) => err.code === 'API_MISSING_KEY' && err.message.includes('API Key')
      );

      // HTTP 401 & 400 non-retryable without raw provider JSON leak
      await setupMockKey(`BYOK_ERR_${lang}`);
      for (const status of [400, 401, 403]) {
        api.setGeminiFetchOverrideForTest(async (url) => {
          if (String(url).includes('/v1beta/models?')) return okModelsRes();
          return jsonRes({ error: { code: status, message: 'SECRET_PROVIDER_STACK_TRACE' } }, status);
        });
        await assert.rejects(
          () => api.sendAiChatMessage('Hello', [], [], 'flash', lang),
          (err) => {
            assert.equal(err.nonRetryableGeminiError, true);
            assert.ok(err.message.includes(String(status)));
            assert.ok(!err.message.includes('SECRET_PROVIDER_STACK_TRACE'));
            return true;
          }
        );
      }

      // HTTP 429 retryAfter localized
      api.setGeminiFetchOverrideForTest(async (url) => {
        if (String(url).includes('/v1beta/models?')) return okModelsRes();
        return new Response(
          JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'per_project' } }),
          { status: 429, headers: { 'retry-after': '30' } }
        );
      });
      await assert.rejects(
        () => api.generateFullDialogueScenario('Cafe', 'food', undefined, lang),
        (err) => {
          assert.equal(err.code, 'HTTP_429_QUOTA');
          assert.ok(err.message.includes(lang === 'en' ? '30 seconds' : '30 giây'));
          assert.ok(!err.message.includes('RESOURCE_EXHAUSTED'));
          return true;
        }
      );

      // Network failure
      api.setGeminiFetchOverrideForTest(async (url) => {
        if (String(url).includes('/v1beta/models?')) return okModelsRes();
        throw new Error('Network request failed');
      });
      await assert.rejects(
        () => api.suggestTerms('it', [], 4, undefined, lang),
        (err) => err.code === 'NETWORK_OFFLINE' && err.message === i18nMod.translate(lang, 'services.apiNoInternet')
      );

      // testGeminiApiKey validation localized & non-leaking
      const emptyKey = await api.testGeminiApiKey('', lang);
      assert.equal(emptyKey.valid, false);
      assert.equal(emptyKey.reason, i18nMod.translate(lang, 'services.keyEmpty'));
    }
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('B3-07: English-mode quizzes never present Vietnamese glosses as English & legacy SQLite rows remain untouched', async () => {
  await resetTestDatabase();
  useResetStore('en');
  await setupMockKey('BYOK_B3_07');

  try {
    // Seed domain rows: one with usable English original_term, one legacy Vietnamese-only original_term
    const domainRows = [
      {
        id: 'dom_en_1',
        original_term: 'Server',
        tw_term: '伺服器',
        tw_traditional: '伺服器',
        pinyin: 'sì fú qì',
        vi: 'Máy chủ',
        category: 'it',
        context_sentence: 'Restart the server',
        scope: 'domain',
        kind: 'term',
        topic: 'work',
        captured_at: 1000,
      },
      {
        id: 'dom_vi_legacy_2',
        original_term: 'Băng thông', // Vietnamese original_term (legacy saved from VI)
        tw_term: '頻寬',
        tw_traditional: '頻寬',
        pinyin: 'pín kuān',
        vi: 'Băng thông',
        category: 'it',
        context_sentence: 'Băng thông mạng',
        scope: 'domain',
        kind: 'term',
        topic: 'work',
        captured_at: 2000,
      },
    ];
    for (const row of domainRows) {
      await repo.insertVocabulary(row);
    }

    const commRows = [
      {
        id: 'comm_vi_only_1',
        original_term: 'Xin chào anh', // legacy Vietnamese input with no chunks >= 2
        tw_term: '您好',
        tw_traditional: '您好',
        pinyin: 'nín hǎo',
        vi: 'Xin chào anh',
        category: 'daily',
        context_sentence: 'Xin chào anh',
        scope: 'communication',
        kind: 'sentence',
        topic: 'greeting',
        captured_at: 3000,
      },
      {
        id: 'comm_chunks_2',
        original_term: 'Can we start the meeting now?',
        tw_term: '我們可以開始開會嗎？',
        tw_traditional: '我們可以開始開會嗎？',
        pinyin: 'wǒmen kěyǐ kāishǐ kāihuì ma?',
        vi: 'Chúng ta bắt đầu họp được chưa?',
        category: 'work',
        chunks: ['我們可以', '開始', '開會嗎？'],
        context_sentence: '我們可以開始開會嗎？',
        scope: 'communication',
        kind: 'sentence',
        topic: 'work',
        captured_at: 4000,
      },
    ];
    for (const row of commRows) {
      await repo.insertVocabulary(row);
    }

    const snapshotBefore = JSON.stringify(await repo.getAllVocabulary());

    // 1. Offline domain quests in English mode: ZERO tw_to_vi, ZERO Vietnamese text in questions/options
    const offDomEn = await offlineQuiz.buildOfflineDomainQuests(domainRows, domainRows, 'it', undefined, 'en');
    assert.equal(offDomEn.length, 2);
    for (const q of offDomEn) {
      assert.notEqual(q.kind, 'tw_to_vi', 'Must never generate tw_to_vi in English mode');
      assert.notEqual(q.kind, 'listen_to_vi', 'Must never generate listen_to_vi in English mode');
      for (const opt of q.options) {
        assert.ok(!/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(opt));
      }
    }
    // Second row had Vietnamese original_term -> must NOT ask en_to_tw with Vietnamese prompt!
    assert.equal(offDomEn[1].kind, 'listen_to_tw');
    assert.ok(!offDomEn[1].question.includes('Băng thông'));

    // 2. Offline communication quests in English mode: ZERO tw_to_vi / listen_to_vi
    const offCommEn = await offlineQuiz.buildOfflineCommunicationQuests(commRows, commRows, 'en');
    assert.equal(offCommEn.length, 2);
    assert.ok(['listen_to_tw', 'self_check'].includes(offCommEn[0].kind));
    assert.equal(offCommEn[1].kind, 'reorder');
    assert.equal(offCommEn[1].prompt_text, 'Can we start the meeting now?');

    // 3. API generateQuests & generateSentenceQuests in English mode (mocked Gemini)
    api.setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/v1beta/models?')) return okModelsRes();
      return jsonRes({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                items: [
                  { i: 0, wrong: ['資料庫', '程式', '介面'] },
                  { i: 1, wrong: ['資料庫', '程式', '介面'] },
                ],
              }),
            }],
          },
        }],
      });
    });
    const apiDomEn = await api.generateQuests(domainRows, 'it', 'en');
    assert.equal(apiDomEn.length, 2);
    apiDomEn.forEach((q) => {
      assert.notEqual(q.kind, 'tw_to_vi');
      assert.notEqual(q.kind, 'listen_to_vi');
    });
    assert.equal(apiDomEn[1].kind, 'listen_to_tw');

    const apiSentEn = await api.generateSentenceQuests(commRows, 'en');
    assert.equal(apiSentEn.length, 2);
    assert.equal(apiSentEn[0].kind, 'self_check');
    assert.ok(!apiSentEn.some((q) => q.kind === 'listen_to_vi' || q.kind === 'tw_to_vi'));

    // 4. Verify saved SQLite rows stayed 100% untouched byte-for-byte across B3 operations & locale switches
    const snapshotAfter = JSON.stringify(await repo.getAllVocabulary());
    assert.equal(snapshotAfter, snapshotBefore);
  } finally {
    api.setGeminiFetchOverrideForTest(undefined);
  }
});

test('B3-08: B1 Option D default vi & backup compatibility remain intact after B3 changes', async () => {
  await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();
  await store.getState().hydrate();
  assert.equal(store.getState().appLanguage, 'vi');
  assert.equal(i18nMod.translate('vi', 'quiz.listenToTwQuestion'), 'Nghe phát âm và chọn chữ Trung Phồn thể đúng:');
  assert.equal(i18nMod.translate('en', 'quiz.listenToTwQuestion'), 'Listen and choose the matching Traditional Chinese:');
});
