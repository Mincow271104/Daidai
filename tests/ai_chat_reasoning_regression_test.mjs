import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const projectRoot = path.resolve(import.meta.dirname, '..');
const buildRoot = path.join(projectRoot, '.tmp-ai-chat-reasoning-test');

function compileProjectForTest() {
  if (fs.existsSync(buildRoot)) fs.rmSync(buildRoot, { recursive: true, force: true });
  for (const dir of ['services', 'utils', 'constants', 'i18n', 'database']) {
    const absDir = path.join(projectRoot, 'src', dir);
    if (!fs.existsSync(absDir)) continue;
    for (const file of fs.readdirSync(absDir)) {
      if (!file.endsWith('.ts') && !file.endsWith('.tsx')) continue;
      const srcPath = path.join(absDir, file);
      const outPath = path.join(buildRoot, dir, file.replace(/\.tsx?$/, '.js'));
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      const source = fs.readFileSync(srcPath, 'utf8');
      const transpiled = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
          resolveJsonModule: true,
          jsx: ts.JsxEmit.React,
        },
        fileName: srcPath,
      });
      fs.writeFileSync(outPath, transpiled.outputText, 'utf8');
    }
  }
}

compileProjectForTest();

const Module = require('node:module');
const origLoad = Module._load;
const memSecureStore = new Map();
let activeDb = null;

Module._load = function (request, parent, isMain) {
  if (request === 'expo-secure-store') {
    return {
      getItemAsync: async (k) => memSecureStore.get(k) ?? null,
      setItemAsync: async (k, v) => { memSecureStore.set(k, v); },
      deleteItemAsync: async (k) => { memSecureStore.delete(k); },
    };
  }
  if (request === 'expo-crypto') {
    const crypto = require('node:crypto');
    return {
      CryptoDigestAlgorithm: { SHA256: 'sha256' },
      digestStringAsync: async (_alg, input) => crypto.createHash('sha256').update(String(input)).digest('hex'),
    };
  }
  if (request === 'expo-notifications') {
    return { setNotificationHandler: () => {} };
  }
  if (request === 'react-native') {
    return { Platform: { OS: 'ios' } };
  }
  if (request === 'expo' || request.startsWith('expo-')) {
    return {};
  }
  if (
    parent?.filename?.startsWith(buildRoot) &&
    (request === './schema' || request.endsWith('/database/schema'))
  ) {
    return {
      getDatabase: () => {
        if (!activeDb) throw new Error('activeDb not initialized');
        return activeDb;
      },
      getReadyDatabase: async () => {
        if (!activeDb) throw new Error('activeDb not initialized');
        return activeDb;
      },
      initDatabase: async () => {},
    };
  }
  return origLoad.apply(this, arguments);
};

const { DatabaseSync } = require('node:sqlite');
const { runMigrations } = require(path.join(buildRoot, 'database/migrations.js'));
const secureKeys = require(path.join(buildRoot, 'services/secureKeys.js'));
const api = require(path.join(buildRoot, 'services/api.js'));
const diag = require(path.join(buildRoot, 'services/diagnostics.js'));
const repo = require(path.join(buildRoot, 'database/repository.js'));
const modelCap = require(path.join(buildRoot, 'services/modelCapabilities.js'));
const { vi } = require(path.join(buildRoot, 'i18n/vi.js'));
const { en } = require(path.join(buildRoot, 'i18n/en.js'));

function makeAdapter(sqlite) {
  return {
    async execAsync(sql) { sqlite.exec(sql); },
    async runAsync(sql, p = []) { return sqlite.prepare(sql).run(...p); },
    async getAllAsync(sql, p = []) { return sqlite.prepare(sql).all(...p); },
    async getFirstAsync(sql, p = []) { return sqlite.prepare(sql).get(...p) ?? null; },
    async withTransactionAsync(task) {
      sqlite.exec('BEGIN IMMEDIATE;');
      try { await task(); sqlite.exec('COMMIT;'); } catch (e) { sqlite.exec('ROLLBACK;'); throw e; }
    },
  };
}

const TEST_KEY = 'AIzaSyFakeReasoningTestKey000000000000';
const EXACT_VI_QUERY = 'Tôi muốn kêu họ tránh đường thì nói sao, ngoài ra còn có thể nói bao nhiêu cách';

function makeModelsRes(models = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-3.6-flash']) {
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    text: async () => JSON.stringify({
      models: models.map((id) => ({ name: `models/${id}`, supportedGenerationMethods: ['generateContent'] })),
    }),
  };
}

function makeCandidateRes(jsonObj, finishReason = 'STOP') {
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    text: async () => JSON.stringify({
      candidates: [
        {
          finishReason,
          content: { parts: [{ text: JSON.stringify(jsonObj) }] },
        },
      ],
      usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 260, totalTokenCount: 380 },
    }),
  };
}

function buildAvoidWayViStructured(overrides = {}) {
  return {
    thought_summary: 'Người Đài thường mở đầu bằng 借過一下 hoặc 不好意思 để giữ lịch sự.',
    content: 'Khi muốn nhờ người khác nhường đường tại Đài Loan, câu tự nhiên và phổ biến nhất là 借過一下。Ngoài ra bạn có thể đổi sắc thái tùy mức độ gấp gáp hoặc lịch sự.',
    primary_phrase: {
      tw: '不好意思，借過一下',
      pinyin: 'bù hǎo yì si, jiè guò yí xià',
      vi: 'Xin lỗi, cho tôi đi nhờ qua một chút',
      en: 'Excuse me, coming through',
      explanation: 'Câu lịch sự, tự nhiên nhất nơi đông người như MRT, siêu thị hay vỉa hè Đài Loan.',
      role: 'recommended',
    },
    variations: [
      { tw: '借過一下', pinyin: 'jiè guò yí xià', vi: 'Cho đi nhờ một chút (ngắn gọn)', en: 'Excuse me (short)', tag: 'Thân mật / Nhanh' },
      { tw: '麻煩讓一下，謝謝', pinyin: 'má fán ràng yí xià, xiè xie', vi: 'Phiền nhường đường một chút, cảm ơn', en: 'Please let me pass, thanks', tag: 'Lịch sự hơn' },
      { tw: '不好意思，讓我過去一下', pinyin: 'bù hǎo yì si, ràng wǒ guò qù yí xià', vi: 'Xin lỗi, cho tôi đi qua một chút', en: 'Excuse me, let me get past', tag: 'Đám đông / Chật hẹp' },
    ],
    key_words: [
      { word: '借過', pinyin: 'jiè guò', meaning: 'xin đi nhờ / tránh đường' },
      { word: '讓一下', pinyin: 'ràng yí xià', meaning: 'nhường đường một chút' },
    ],
    cultural_insight: 'Tại Đài Loan, nói 不好意思 trước 借過一下 giúp giảm cảm giác thúc giục.',
    ...overrides,
  };
}

async function resetEnv() {
  memSecureStore.clear();
  diag.clearDiagnostics();
  api.clearModelCooldownsForTest();
  modelCap.invalidateModelCapabilitiesCache();
  const sqlite = new DatabaseSync(':memory:');
  activeDb = makeAdapter(sqlite);
  await runMigrations(activeDb);
  await repo.setSetting('network_online_override', '1');
  await secureKeys.saveSecureGeminiKeys([TEST_KEY]);
  await api.ensureGeminiKeysInitialized();
  await api.setCustomUserKeys([TEST_KEY]);
}

test('R-01 & R-12: Pass 1 + Pass 2 complete structured response for exact Vietnamese multi-alternative query', async () => {
  await resetEnv();
  const seenCalls = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    const body = JSON.parse(init.body);
    seenCalls.push({
      thinking: body.generationConfig?.thinkingConfig?.thinkingLevel,
      hasAuditNotes: Boolean(body.generationConfig?.responseSchema?.properties?.audit_notes),
      promptText: body.contents?.[0]?.parts?.[0]?.text || '',
    });
    if (seenCalls.length === 1) {
      return makeCandidateRes(buildAvoidWayViStructured());
    }
    return makeCandidateRes({
      audit_notes: 'Verified 100% Taiwan Traditional Chinese and 1-1 Pinyin.',
      ...buildAvoidWayViStructured(),
    });
  });

  const reply = await api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi');
  assert.equal(seenCalls.length, 2);
  assert.equal(seenCalls[0].thinking, 'low');
  assert.equal(seenCalls[0].hasAuditNotes, false);
  assert.equal(seenCalls[1].thinking, 'medium');
  assert.equal(seenCalls[1].hasAuditNotes, true);
  assert.ok(seenCalls[1].promptText.includes('不好意思，借過一下'));

  // Semantic & structural completeness (not merely substring match)
  assert.equal(reply.tw, '不好意思，借過一下');
  assert.equal(reply.pinyin, 'bù hǎo yì si, jiè guò yí xià');
  assert.ok(reply.vi.length > 0 && reply.explanation.length > 0);
  assert.equal(reply.phrase_role, 'recommended');
  const meta = JSON.parse(reply.metadata || '{}');
  assert.equal(meta.partial_reasoning, undefined);
  assert.equal(meta.audit_notes, undefined);
  assert.ok(Array.isArray(meta.variations) && meta.variations.length >= 3);
  assert.ok(meta.variations.every((v) => v.tw && v.pinyin && v.vi && v.tag));
  assert.ok(Array.isArray(meta.key_words) && meta.key_words.length >= 2);
});

test('R-02: Pass 1 consumes ~12s of 36s shared budget and Pass 2 completes cleanly within remaining budget', async () => {
  await resetEnv();
  let clock = 2_000_000;
  let callCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    callCount += 1;
    if (callCount === 1) {
      clock += 12_000;
      return makeCandidateRes(buildAvoidWayViStructured());
    }
    clock += 8_000; // Total 20s <= 36s
    return makeCandidateRes({
      audit_notes: 'Pass 2 completed within remaining 24s budget.',
      ...buildAvoidWayViStructured({
        primary_phrase: {
          tw: '不好意思，借過一下',
          pinyin: 'bù hǎo yì si, jiè guò yí xià',
          vi: 'Xin lỗi, cho tôi đi nhờ một chút',
          en: 'Excuse me, coming through',
          explanation: 'Refined in Pass 2.',
          role: 'recommended',
        },
      }),
    });
  });

  const reply = await api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi', {
    nowFn: () => clock,
  });
  assert.equal(callCount, 2);
  assert.equal(reply.explanation, 'Refined in Pass 2.');
  assert.equal(JSON.parse(reply.metadata || '{}').partial_reasoning, undefined);
});

test('R-03: Pass 2 hits shared deadline -> returns structured Pass 1 result with honest time-budget notice', async () => {
  await resetEnv();
  let clock = 3_000_000;
  let callCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    callCount += 1;
    if (callCount === 1) {
      clock += 6_000;
      return makeCandidateRes(buildAvoidWayViStructured());
    }
    clock += 35_000;
    return { ok: false, status: 503, headers: { get: () => null }, text: async () => '{}' };
  });

  const reply = await api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi', {
    nowFn: () => clock,
  });
  assert.equal(reply.tw, '不好意思，借過一下');
  assert.equal(reply.pinyin, 'bù hǎo yì si, jiè guò yí xià');
  assert.equal(reply.phrase_role, 'recommended');
  const meta = JSON.parse(reply.metadata || '{}');
  assert.equal(meta.partial_reasoning, true);
  assert.equal(meta.pass2_fallback_reason, 'DEADLINE_EXCEEDED');
  assert.equal(meta.variations.length, 3);
  assert.equal(api.resolvePartialReasoningNoticeKey(meta.pass2_fallback_reason), 'aiChat.partialReasoningNote');
  assert.ok(vi.aiChat.partialReasoningNote.includes('ngân sách thời gian'));
});

test('R-04: Pass 2 gets HTTP 503 then recovers on fallback model -> full Pass 2 answer without partial warning', async () => {
  await resetEnv();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    genCount += 1;
    if (genCount === 1) return makeCandidateRes(buildAvoidWayViStructured());
    if (genCount === 2) {
      return { ok: false, status: 503, headers: { get: () => null }, text: async () => JSON.stringify({ error: { message: 'High demand' } }) };
    }
    return makeCandidateRes({
      audit_notes: 'Recovered on fallback model.',
      ...buildAvoidWayViStructured(),
    });
  });

  const reply = await api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi');
  assert.equal(genCount, 3);
  assert.equal(JSON.parse(reply.metadata || '{}').partial_reasoning, undefined);
  assert.equal(reply.tw, '不好意思，借過一下');
});

test('R-05: Pass 2 gets generic quota 429 mentioning billing copy -> falls back cleanly without misclassifying as hard billing', async () => {
  await resetEnv();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    genCount += 1;
    if (genCount === 1) return makeCandidateRes(buildAvoidWayViStructured());
    if (genCount === 2) {
      return {
        ok: false,
        status: 429,
        headers: { get: () => null },
        text: async () => JSON.stringify({
          error: {
            code: 429,
            status: 'RESOURCE_EXHAUSTED',
            message: 'Rate limit exceeded per minute (PerMinute). Please check your plan and billing details.',
          },
        }),
      };
    }
    return makeCandidateRes({ audit_notes: 'Fallback ok.', ...buildAvoidWayViStructured() });
  });

  const reply = await api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi');
  assert.equal(genCount, 3);
  assert.equal(JSON.parse(reply.metadata || '{}').partial_reasoning, undefined);
});

test('R-06: Pass 2 gets hard billing/tier error -> stops safely and labels BILLING_ERROR (not timeout)', async () => {
  await resetEnv();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes();
    genCount += 1;
    if (genCount === 1) return makeCandidateRes(buildAvoidWayViStructured());
    return {
      ok: false,
      status: 429,
      headers: { get: () => null },
      text: async () => JSON.stringify({
        error: {
          code: 429,
          status: 'RESOURCE_EXHAUSTED',
          message: 'Billing must be enabled on this project.',
          details: [{ reason: 'BILLING_DISABLED' }],
        },
      }),
    };
  });

  const reply = await api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi');
  const meta = JSON.parse(reply.metadata || '{}');
  assert.equal(meta.partial_reasoning, true);
  assert.equal(meta.pass2_fallback_reason, 'BILLING_ERROR');
  const noticeKey = api.resolvePartialReasoningNoticeKey(meta.pass2_fallback_reason);
  assert.equal(noticeKey, 'aiChat.partialReasoningAuthBillingNote');
  assert.ok(!vi.aiChat.partialReasoningAuthBillingNote.includes('ngân sách thời gian'));
});

test('R-07: Pass 2 gets HTTP 400 -> accurately categorized BAD_REQUEST & validation notice (never says time budget)', async () => {
  await resetEnv();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    genCount += 1;
    if (genCount === 1) return makeCandidateRes(buildAvoidWayViStructured());
    return {
      ok: false,
      status: 400,
      headers: { get: () => null },
      text: async () => JSON.stringify({ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'Invalid schema' } }),
    };
  });

  const reply = await api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi');
  const meta = JSON.parse(reply.metadata || '{}');
  assert.equal(meta.partial_reasoning, true);
  assert.equal(meta.pass2_fallback_reason, 'BAD_REQUEST');
  assert.equal(api.resolvePartialReasoningNoticeKey(meta.pass2_fallback_reason), 'aiChat.partialReasoningValidationNote');
});

test('R-08: Pass 2 returns malformed/truncated JSON -> no infinite retry and structured Pass 1 tagged INVALID_RESPONSE', async () => {
  await resetEnv();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    genCount += 1;
    if (genCount === 1) return makeCandidateRes(buildAvoidWayViStructured());
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => JSON.stringify({
        candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{"audit_notes": "broken' }] } }],
      }),
    };
  });

  const reply = await api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi');
  const meta = JSON.parse(reply.metadata || '{}');
  assert.equal(meta.partial_reasoning, true);
  assert.equal(meta.pass2_fallback_reason, 'INVALID_RESPONSE');
  assert.equal(reply.tw, '不好意思，借過一下');
});

test('R-09 & R-10: Caller abort during Pass 1 or Pass 2 propagates REQUEST_ABORTED (never converts to partial answer)', async () => {
  await resetEnv();
  // R-09: Abort in Pass 1
  const ac1 = new AbortController();
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    ac1.abort();
    const e = new Error('Aborted');
    e.name = 'AbortError';
    throw e;
  });
  await assert.rejects(
    () => api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi', { signal: ac1.signal }),
    (e) => e.code === 'REQUEST_ABORTED'
  );

  // R-10: Abort in Pass 2
  const ac2 = new AbortController();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    genCount += 1;
    if (genCount === 1) return makeCandidateRes(buildAvoidWayViStructured());
    ac2.abort();
    const e = new Error('Aborted');
    e.name = 'AbortError';
    throw e;
  });
  await assert.rejects(
    () => api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi', { signal: ac2.signal }),
    (e) => e.code === 'REQUEST_ABORTED'
  );
});

test('R-11: Pass 1 fails -> Pass 2 does NOT run with an empty draft', async () => {
  await resetEnv();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    genCount += 1;
    return { ok: false, status: 503, headers: { get: () => null }, text: async () => '{}' };
  });

  await assert.rejects(
    () => api.sendAiChatMessage(EXACT_VI_QUERY, [], [], 'reasoning', 'vi'),
    (e) => !!e
  );
  // 1st call exhausted/failed Pass 1; Pass 2 never fired
  assert.ok(genCount <= 3);
});

test('R-13: English app language Reasoning request preserves EN localization, Traditional Chinese & Pinyin', async () => {
  await resetEnv();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    genCount += 1;
    const payload = {
      thought_summary: 'Polite phrasing is preferred in crowded Taipei MRT stations.',
      content: 'Say 不好意思，借過一下 to politely ask someone to step aside.',
      primary_phrase: {
        tw: '不好意思，借過一下',
        pinyin: 'bù hǎo yì si, jiè guò yí xià',
        vi: 'Xin lỗi, cho tôi đi nhờ một chút',
        en: 'Excuse me, coming through',
        explanation: 'Standard polite expression in Taiwan.',
        role: 'recommended',
      },
      variations: [
        { tw: '借過一下', pinyin: 'jiè guò yí xià', vi: 'Cho đi nhờ chút', en: 'Excuse me (quick)', tag: 'Casual / Quick' },
      ],
      key_words: [{ word: '借過', pinyin: 'jiè guò', meaning: 'to ask to pass' }],
      cultural_insight: '',
    };
    return makeCandidateRes(genCount === 1 ? payload : { audit_notes: 'OK', ...payload });
  });

  const reply = await api.sendAiChatMessage('How do I ask people to step aside in Taiwan, and what other ways exist?', [], [], 'reasoning', 'en');
  assert.equal(reply.tw, '不好意思，借過一下');
  assert.equal(reply.en, 'Excuse me, coming through');
  assert.ok(en.aiChat.partialReasoningServiceNote.includes('temporarily unavailable'));
});

test('R-14 & R-15: Culture zero-bloat hides card when tw="" while quoted partner phrase preserves role="quote"', async () => {
  await resetEnv();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    genCount += 1;
    if (genCount <= 2) {
      const culture = {
        thought_summary: '',
        content: 'Trong văn hóa Đài Loan, tiền mừng đám cưới thường chọn số chẵn như 2000 hoặc 3600 TWD và tránh số 4.',
        primary_phrase: { tw: '', pinyin: '', vi: '', en: '', explanation: '', role: 'vocab' },
        variations: [],
        key_words: [],
        cultural_insight: '',
      };
      return makeCandidateRes(genCount === 1 ? culture : { audit_notes: 'Zero-bloat verified', ...culture });
    }
    const quotePayload = {
      thought_summary: 'Đây là cách nói lịch sự thường gặp khi đối tác muốn cân nhắc thêm.',
      content: 'Câu "我再考慮看看" nghĩa là đối tác cần thêm thời gian suy nghĩ, chưa hẳn là từ chối dứt khoát.',
      primary_phrase: {
        tw: '我再考慮看看',
        pinyin: 'wǒ zài kǎo lǜ kàn kan',
        vi: 'Để tôi cân nhắc thêm xem sao',
        en: 'Let me think about it a bit more',
        explanation: 'Câu trích dẫn từ đối tác.',
        role: 'quote',
      },
      variations: [],
      key_words: [],
      cultural_insight: '',
    };
    return makeCandidateRes(genCount === 3 ? quotePayload : { audit_notes: 'Quote preserved', ...quotePayload });
  });

  const cultureReply = await api.sendAiChatMessage('Đi đám cưới Đài Loan nên mừng bao nhiêu tiền?', [], [], 'reasoning', 'vi');
  assert.equal(cultureReply.tw, '');
  assert.equal(cultureReply.pinyin, '');

  const quoteReply = await api.sendAiChatMessage('Đối tác nói 我再考慮看看 nghĩa là gì?', [], [], 'reasoning', 'vi');
  assert.equal(quoteReply.tw, '我再考慮看看');
  assert.equal(quoteReply.phrase_role, 'quote');
});

test('R-16: Flash mode remains fast single-pass structured behavior unchanged', async () => {
  await resetEnv();
  let genCount = 0;
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    if (String(url).includes('/models?')) return makeModelsRes(['gemini-3.5-flash-lite']);
    genCount += 1;
    const body = JSON.parse(init.body);
    assert.equal(body.generationConfig?.thinkingConfig?.thinkingLevel, 'minimal');
    return makeCandidateRes({
      content: 'Bạn có thể nói 借過一下.',
      tw: '借過一下',
      pinyin: 'jiè guò yí xià',
      vi: 'Cho đi nhờ một chút',
      en: 'Excuse me',
      explanation: 'Ngắn gọn, lịch sự.',
      phrase_role: 'recommended',
    });
  });

  const flashReply = await api.sendAiChatMessage('Nói tránh đường thế nào?', [], [], 'flash', 'vi');
  assert.equal(genCount, 1);
  assert.equal(flashReply.tw, '借過一下');
  assert.equal(flashReply.phrase_role, 'recommended');
});

test.after(() => {
  Module._load = origLoad;
  if (fs.existsSync(buildRoot)) fs.rmSync(buildRoot, { recursive: true, force: true });
});
