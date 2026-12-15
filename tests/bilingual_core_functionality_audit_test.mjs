import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  compileSitModules,
  loadCompiled,
  mockState,
  projectRoot,
  resetTestDatabase,
} from './sit/helpers.mjs';

compileSitModules();

const { createRecorderController } = loadCompiled('src/utils/recorderController.js');
const { isTransientCacheAudioUri } = loadCompiled('src/utils/recorderLifecycle.js');
const i18nMod = loadCompiled('src/i18n/index.js');
const { vi: viDict } = loadCompiled('src/i18n/vi.js');
const { en: enDict } = loadCompiled('src/i18n/en.js');
const localeStoreMod = loadCompiled('src/store/localeStore.js');
const api = loadCompiled('src/services/api.js');
const aiPrompts = loadCompiled('src/services/aiPrompts.js');
const quotaTracker = loadCompiled('src/services/quotaTracker.js');
const repo = loadCompiled('src/database/repository.js');
const fieldsMod = loadCompiled('src/constants/fields.js');
const topicsMod = loadCompiled('src/constants/topics.js');
const scenariosMod = loadCompiled('src/constants/scenarios.js');
const phrasesMod = loadCompiled('src/constants/phrases.js');
const offlinePhrasesMod = loadCompiled('src/constants/offlinePhrases.js');
const notificationsMod = loadCompiled('src/services/notifications.js');
const secureKeys = loadCompiled('src/services/secureKeys.js');
const modelCap = loadCompiled('src/services/modelCapabilities.js');
const diagMod = loadCompiled('src/services/diagnostics.js');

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

async function setupMockKey(key = 'BYOK_AUDIT_TEST_KEY') {
  mockState.secureStore.clear();
  await secureKeys.saveSecureGeminiKeys([key]);
  await api.ensureGeminiKeysInitialized();
  api.setCustomUserKeys([key]);
  modelCap.invalidateModelCapabilitiesCache();
  api.clearModelCooldownsForTest();
}

function makeFakeClock(initial = 1_000_000) {
  let now = initial;
  const intervals = [];
  const timeouts = [];
  let timerSeq = 1;
  return {
    now: () => now,
    advance(ms) {
      now += ms;
    },
    setInterval(fn, ms) {
      const id = timerSeq++;
      intervals.push({ id, fn, ms, cancelled: false });
      return id;
    },
    clearInterval(id) {
      const item = intervals.find((x) => x.id === id);
      if (item) item.cancelled = true;
    },
    setTimeout(fn, ms) {
      const id = timerSeq++;
      timeouts.push({ id, fn, triggerAt: now + ms, cancelled: false, fired: false });
      return id;
    },
    clearTimeout(id) {
      const item = timeouts.find((x) => x.id === id);
      if (item) item.cancelled = true;
    },
    async tickIntervals() {
      for (const item of [...intervals]) {
        if (!item.cancelled) await item.fn();
      }
    },
    async fireTimeoutsDue() {
      for (const item of [...timeouts]) {
        if (!item.cancelled && !item.fired && now >= item.triggerAt) {
          item.fired = true;
          await item.fn();
        }
      }
    },
  };
}

function makeControllerRig(overrides = {}) {
  const clock = makeFakeClock();
  const stateHistory = [];
  const audioModeCalls = [];
  const errors = [];
  const autoStops = [];
  const diagnostics = [];
  const deletedUris = [];
  const prepareOptionsSeen = [];
  let stopCallCount = 0;
  let ttsStoppedCount = 0;

  let currentUri = overrides.uri ?? 'file:///mock/cache/Audio/rec_1.m4a';
  let nativeIsRecording = false;
  let meteringValue = 'initialMetering' in overrides ? overrides.initialMetering : -25;
  let statusOverride = overrides.statusOverride ?? {};
  let fileInfoResult = overrides.fileInfo ?? { exists: true, size: 4096 };
  let prepareAttempts = 0;

  const nativeRecorder = {
    get uri() {
      return currentUri;
    },
    get isRecording() {
      return nativeIsRecording;
    },
    async prepareToRecordAsync(opts) {
      prepareOptionsSeen.push(opts);
      prepareAttempts += 1;
      if (overrides.failPrepare) {
        throw new Error(overrides.failPrepareMessage || 'Prepare failure');
      }
      if (overrides.failFirstPrepareAlreadyPrepared && prepareAttempts === 1) {
        throw new Error('AudioRecorderAlreadyPreparedException');
      }
    },
    record(opts) {
      if (overrides.recordArgsCheck) overrides.recordArgsCheck(opts);
      if (overrides.throwOnRecord) {
        throw new Error('Native record threw');
      }
      nativeIsRecording = overrides.failNativeStart ? false : true;
      return { isRecording: nativeIsRecording };
    },
    async stop() {
      stopCallCount += 1;
      if (overrides.throwOnStop) {
        throw new Error('Stop failure');
      }
      nativeIsRecording = false;
      return overrides.stopReturn ?? { url: currentUri, durationMillis: clock.now() - 1_000_000 };
    },
    getStatus() {
      return {
        canRecord: true,
        isRecording: nativeIsRecording,
        durationMillis: nativeIsRecording ? clock.now() - 1_000_000 : 0,
        metering: meteringValue,
        mediaServicesDidReset: false,
        url: currentUri,
        ...statusOverride,
      };
    },
  };

  const ctrl = createRecorderController(
    {
      requestPermissions: async () => ({ granted: overrides.permissionGranted ?? true }),
      setAudioMode: async (opts) => {
        if (overrides.failAudioMode && opts.allowsRecording) {
          throw new Error('AVAudioSession unavailable');
        }
        audioModeCalls.push(opts);
      },
      stopTts: async () => {
        ttsStoppedCount += 1;
      },
      getRecorder: () => (overrides.nullRecorder ? null : nativeRecorder),
      getFileInfo: async () =>
        typeof fileInfoResult === 'function' ? fileInfoResult() : fileInfoResult,
      deleteTransientFile: async (uri) => {
        deletedUris.push(uri);
        return true;
      },
      recordOptions: { preset: 'HIGH_QUALITY', isMeteringEnabled: true },
      onStateChange: (s) => stateHistory.push({ ...s }),
      onAutoStop: (res) => autoStops.push(res),
      onError: (err) => errors.push(err),
      onDiagnostic: (ev) => diagnostics.push(ev),
      now: clock.now,
      setInterval: clock.setInterval,
      clearInterval: clock.clearInterval,
      setTimeout: clock.setTimeout,
      clearTimeout: clock.clearTimeout,
    },
    overrides.controllerOptions
  );

  return {
    ctrl,
    clock,
    stateHistory,
    audioModeCalls,
    errors,
    autoStops,
    diagnostics,
    deletedUris,
    prepareOptionsSeen,
    getStopCallCount: () => stopCallCount,
    getTtsStoppedCount: () => ttsStoppedCount,
    setMetering: (m) => {
      meteringValue = m;
    },
    setNativeIsRecording: (v) => {
      nativeIsRecording = v;
    },
    setFileInfo: (fi) => {
      fileInfoResult = fi;
    },
    setUri: (u) => {
      currentUri = u;
    },
    setStatusOverride: (s) => {
      statusOverride = s;
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// GROUP 1: RECORDING PIPELINE REGRESSION TESTS (REC-01 .. REC-18)
// ═══════════════════════════════════════════════════════════════════════════════

test('REC-01: permission denied never enters recording state and logs diagnostic', async () => {
  const rig = makeControllerRig({ permissionGranted: false });
  const ok = await rig.ctrl.startRecording();
  assert.equal(ok, false);
  assert.equal(rig.ctrl.getState().isRecording, false);
  assert.equal(rig.errors.length, 1);
  assert.equal(rig.errors[0].code, 'REC_PERMISSION_DENIED');
  assert.equal(rig.audioModeCalls.some((c) => c.allowsRecording), false);
  assert.equal(rig.diagnostics.some((d) => d.errorCode === 'REC_PERMISSION_DENIED'), true);
});

test('REC-02: prepareToRecordAsync error is NOT swallowed and restores playback audio mode', async () => {
  const rig = makeControllerRig({ failPrepare: true });
  const ok = await rig.ctrl.startRecording();
  assert.equal(ok, false);
  assert.equal(rig.ctrl.getState().isRecording, false);
  assert.equal(rig.errors[0].code, 'REC_PREPARE_FAILED');
  assert.equal(rig.audioModeCalls.at(-1).allowsRecording, false);
});

test('REC-03: silent native record() failure prevents fake 0s Listening state', async () => {
  let sawForDuration = false;
  const rig = makeControllerRig({
    failNativeStart: true,
    recordArgsCheck: (opts) => {
      if (opts !== undefined) sawForDuration = true;
    },
  });
  const ok = await rig.ctrl.startRecording();
  assert.equal(sawForDuration, false, 'Bare record() must be called so iOS runs guarded startRecording()');
  assert.equal(ok, false);
  assert.equal(rig.ctrl.getState().isRecording, false);
  assert.equal(rig.errors[0].code, 'REC_START_FAILED');
  assert.equal(rig.audioModeCalls.at(-1).allowsRecording, false);
});

test('REC-04: AudioRecorderAlreadyPrepared recovery stops stale recorder and retries prepare once', async () => {
  const rig = makeControllerRig({ failFirstPrepareAlreadyPrepared: true });
  const ok = await rig.ctrl.startRecording();
  assert.equal(ok, true);
  assert.equal(rig.getStopCallCount(), 1);
  assert.equal(rig.prepareOptionsSeen.length, 2);
  assert.equal(rig.ctrl.getState().isRecording, true);
  await rig.ctrl.cancelRecording();
});

test('REC-05: monotonic timer advances duration seconds cleanly and resets after stop', async () => {
  const rig = makeControllerRig();
  assert.equal(await rig.ctrl.startRecording(), true);
  assert.equal(rig.ctrl.getState().duration, 0);

  rig.clock.advance(1050);
  await rig.clock.tickIntervals();
  assert.equal(rig.ctrl.getState().duration, 1);

  rig.clock.advance(1050);
  await rig.clock.tickIntervals();
  assert.equal(rig.ctrl.getState().duration, 2);

  const stopRes = await rig.ctrl.stopRecording();
  assert.equal(stopRes.durationMs, 2100);
  assert.equal(rig.ctrl.getState().isRecording, false);
  assert.equal(rig.ctrl.getState().duration, 0);
});

test('REC-06: manual Done returns valid URI, restores audio mode, emits privacy-safe diagnostics', async () => {
  const rig = makeControllerRig();
  await rig.ctrl.startRecording();
  rig.clock.advance(1400);
  await rig.clock.tickIntervals();
  const res = await rig.ctrl.stopRecording();

  assert.equal(res.uri, 'file:///mock/cache/Audio/rec_1.m4a');
  assert.equal(res.durationMs, 1400);
  assert.equal(res.stopReason, 'manual');
  assert.equal(res.errorCode, undefined);
  assert.equal(rig.audioModeCalls.at(-1).allowsRecording, false);
  assert.equal(rig.diagnostics.some((d) => d.phase === 'stop'), true);
  assert.equal(JSON.stringify(rig.diagnostics).includes('rec_1.m4a'), false);
});

test('REC-07: ultra-short recording (<500ms) cleans cache and surfaces REC_TOO_SHORT non-silently', async () => {
  const rig = makeControllerRig();
  await rig.ctrl.startRecording();
  rig.clock.advance(250);
  const res = await rig.ctrl.stopRecording();

  assert.equal(res.uri, null);
  assert.equal(res.durationMs, 250);
  assert.equal(res.errorCode, 'REC_TOO_SHORT');
  assert.ok(res.errorMessage && res.errorMessage.length > 0);
  assert.equal(rig.deletedUris.length, 1);
});

test('REC-08: unavailable metering marks vadState as uncertain so valid audio is not discarded', async () => {
  const rig = makeControllerRig({ initialMetering: undefined });
  await rig.ctrl.startRecording();
  rig.clock.advance(900);
  await rig.clock.tickIntervals();
  const res = await rig.ctrl.stopRecording();

  assert.equal(res.uri, 'file:///mock/cache/Audio/rec_1.m4a');
  assert.equal(res.vadState, 'uncertain');
  assert.equal(res.hasSpoken, false);
  assert.equal(res.errorCode, undefined);
});

test('REC-09: reliable metered silence produces vadState=silent cleanly distinct from missing file', async () => {
  const rig = makeControllerRig({ initialMetering: -65 });
  await rig.ctrl.startRecording();
  for (let i = 0; i < 4; i++) {
    rig.clock.advance(150);
    await rig.clock.tickIntervals();
  }
  const res = await rig.ctrl.stopRecording();

  assert.equal(res.uri, 'file:///mock/cache/Audio/rec_1.m4a');
  assert.equal(res.vadState, 'silent');
  assert.equal(res.hasSpoken, false);
  assert.equal(res.errorCode, undefined);
});

test('REC-10: metered speech followed by silenceTimeoutMs triggers VAD auto-stop once', async () => {
  const rig = makeControllerRig({
    initialMetering: -18,
    controllerOptions: { autoStopOnSilence: true, silenceTimeoutMs: 1500 },
  });
  await rig.ctrl.startRecording();
  rig.clock.advance(200);
  await rig.clock.tickIntervals();
  assert.equal(rig.ctrl.getState().hasSpoken, true);

  rig.setMetering(-60);
  rig.clock.advance(1600);
  await rig.clock.tickIntervals();

  assert.equal(rig.autoStops.length, 1);
  assert.equal(rig.autoStops[0].stopReason, 'vad_silence');
  assert.equal(rig.autoStops[0].vadState, 'spoken');
  assert.equal(rig.getStopCallCount(), 1);
});

test('REC-11: maxDuration cap stops once and subsequent manual stop is rejected safely', async () => {
  const rig = makeControllerRig({ controllerOptions: { maxDurationMs: 3000, autoStopOnSilence: false } });
  await rig.ctrl.startRecording();
  rig.clock.advance(3000);
  await rig.clock.fireTimeoutsDue();

  assert.equal(rig.autoStops.length, 1);
  assert.equal(rig.autoStops[0].stopReason, 'max_duration');
  const second = await rig.ctrl.stopRecording();
  assert.equal(second.uri, null);
  assert.equal(rig.getStopCallCount(), 1);
});

test('REC-12: concurrent manual Done + native isFinished converges to single terminal stop', async () => {
  const rig = makeControllerRig({ controllerOptions: { autoStopOnSilence: false } });
  await rig.ctrl.startRecording();
  rig.clock.advance(1200);

  const [manualRes] = await Promise.all([
    rig.ctrl.stopRecording(),
    rig.ctrl.handleStatusUpdate({ isFinished: true, url: 'file:///mock/cache/Audio/rec_1.m4a' }),
  ]);

  assert.equal(rig.getStopCallCount(), 1);
  assert.equal(manualRes.stopReason, 'manual');
  assert.equal(rig.autoStops.length, 0);
});

test('REC-13: mediaServicesDidReset transitions out of recording and notifies error', async () => {
  const rig = makeControllerRig();
  await rig.ctrl.startRecording();
  rig.clock.advance(700);
  await rig.ctrl.handleStatusUpdate({ mediaServicesDidReset: true, hasError: true });

  assert.equal(rig.ctrl.getState().isRecording, false);
  assert.equal(rig.autoStops.length, 1);
  assert.equal(rig.autoStops[0].errorCode, 'REC_MEDIA_RESET');
  assert.equal(rig.audioModeCalls.at(-1).allowsRecording, false);
});

test('REC-14: native recorder becoming inactive during polls halts instead of hanging at 0s', async () => {
  const rig = makeControllerRig();
  await rig.ctrl.startRecording();
  rig.setNativeIsRecording(false);
  for (let i = 0; i < 3; i++) {
    rig.clock.advance(120);
    await rig.clock.tickIntervals();
  }
  assert.equal(rig.ctrl.getState().isRecording, false);
  assert.equal(rig.autoStops.length, 1);
  assert.equal(rig.autoStops[0].errorCode, 'REC_NATIVE_ERROR');
});

test('REC-15: missing or zero-byte recorded file fails with REC_FILE_MISSING / REC_FILE_EMPTY', async () => {
  const rigMissing = makeControllerRig({ fileInfo: { exists: false, size: 0 } });
  await rigMissing.ctrl.startRecording();
  rigMissing.clock.advance(900);
  const resMissing = await rigMissing.ctrl.stopRecording();
  assert.equal(resMissing.uri, null);
  assert.equal(resMissing.errorCode, 'REC_FILE_MISSING');

  const rigEmpty = makeControllerRig({ fileInfo: { exists: true, size: 0 } });
  await rigEmpty.ctrl.startRecording();
  rigEmpty.clock.advance(900);
  const resEmpty = await rigEmpty.ctrl.stopRecording();
  assert.equal(resEmpty.uri, null);
  assert.equal(resEmpty.errorCode, 'REC_FILE_EMPTY');
  assert.equal(rigEmpty.deletedUris.length, 1);
});

test('REC-16: cancelRecording & unmount clean transient cache URIs safely and preserve documents paths', async () => {
  const rig = makeControllerRig();
  await rig.ctrl.startRecording();
  rig.clock.advance(600);
  await rig.ctrl.cancelRecording();
  assert.equal(rig.deletedUris[0], 'file:///mock/cache/Audio/rec_1.m4a');
  assert.equal(rig.ctrl.getState().isRecording, false);

  assert.equal(isTransientCacheAudioUri('file:///mock/documents/native_feedback_1.m4a'), false);
  assert.equal(isTransientCacheAudioUri('file:///mock/cache/Audio/rec_1.m4a'), true);

  await rig.ctrl.startRecording();
  rig.ctrl.unmount();
  assert.equal(rig.getStopCallCount(), 2);
});

test('REC-17: retry recording immediately after previous stop passes fresh recordOptions and succeeds', async () => {
  const rig = makeControllerRig();
  assert.equal(await rig.ctrl.startRecording(), true);
  rig.clock.advance(800);
  const first = await rig.ctrl.stopRecording();
  assert.equal(first.errorCode, undefined);

  rig.setUri('file:///mock/cache/Audio/rec_2.m4a');
  assert.equal(await rig.ctrl.startRecording(), true);
  rig.clock.advance(900);
  const second = await rig.ctrl.stopRecording();
  assert.equal(second.uri, 'file:///mock/cache/Audio/rec_2.m4a');
  assert.equal(rig.prepareOptionsSeen.length, 2);
  assert.deepEqual(rig.prepareOptionsSeen[1], { preset: 'HIGH_QUALITY', isMeteringEnabled: true });
});

test('REC-18: startRecording stops active TTS first, and transcribeSpeech surfaces missing file / API key error instead of fake silence', async () => {
  const rig = makeControllerRig();
  await rig.ctrl.startRecording();
  assert.equal(rig.getTtsStoppedCount(), 1);
  await rig.ctrl.cancelRecording();

  await resetTestDatabase();
  const sampleFile = path.join(mockState.tempFsRoot, 'rec18_valid.m4a');
  fs.writeFileSync(sampleFile, Buffer.from('FAKE_M4A_BYTES'));

  await setupMockKey('BAD_KEY_REC18');
  api.setGeminiFetchOverrideForTest(async (url) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) return okModelsRes();
    return jsonRes({ error: { message: 'API key expired or invalid' } }, 401);
  });

  await assert.rejects(
    () => api.transcribeSpeech(`file://${sampleFile}`, 'zh', 'it', 1200, 'en'),
    (err) => err && /API|401|key/i.test(err.message)
  );
  await assert.rejects(
    () => api.transcribeSpeech('', 'zh', 'it', 1200, 'en'),
    (err) => err && err.code === 'REC_FILE_MISSING'
  );
  api.setGeminiFetchOverrideForTest(undefined);
});

// ═══════════════════════════════════════════════════════════════════════════════
// GROUP 2: BILINGUAL LOCALIZATION & UI AUDIT TESTS (LOC-01 .. LOC-10)
// ═══════════════════════════════════════════════════════════════════════════════

function flattenDict(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flattenDict(v, p, out);
    else out[p] = String(v);
  }
  return out;
}

test('LOC-01: vi.ts and en.ts maintain 100% key and interpolation placeholder parity', () => {
  const fVi = flattenDict(viDict);
  const fEn = flattenDict(enDict);
  assert.deepEqual(Object.keys(fVi).sort(), Object.keys(fEn).sort());
  for (const k of Object.keys(fVi)) {
    const pVi = [...fVi[k].matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
    const pEn = [...fEn[k].matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
    assert.deepEqual(pVi, pEn, `Placeholder mismatch at key ${k}`);
  }
});

test('LOC-02: en.ts contains zero leaked Vietnamese text outside explicit langVi & role translation maps', () => {
  const fEn = flattenDict(enDict);
  const viCharRe = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]/;
  for (const [k, v] of Object.entries(fEn)) {
    if (k === 'settings.langVi' || k.startsWith('components.dialogueRoleMap.')) continue;
    assert.equal(viCharRe.test(v), false, `Unexpected Vietnamese characters in en.ts at ${k}: ${v}`);
  }
});

test('LOC-03: UI chrome files have zero unlocalized hardcoded Vietnamese labels or modal titles', () => {
  const confirmCardSrc = fs.readFileSync(path.join(projectRoot, 'src/components/ConfirmCard.tsx'), 'utf8');
  assert.equal(confirmCardSrc.includes('title="Chọn chủ đề cho câu"'), false);
  assert.ok(confirmCardSrc.includes("t('components.confirmCardTopicPickerTitle')"));

  const dialogueSrc = fs.readFileSync(path.join(projectRoot, 'src/components/DialogueModal.tsx'), 'utf8');
  assert.equal(dialogueSrc.includes('`Hội thoại:'), false);
  assert.ok(dialogueSrc.includes("t('components.dialogueContextPrefix'"));

  const repoSrc = fs.readFileSync(path.join(projectRoot, 'src/database/repository.ts'), 'utf8');
  assert.equal(repoSrc.includes("'Tên chủ đề không được để trống'"), false);
  assert.equal(repoSrc.includes("'Tên ngành không được để trống'"), false);
});

test('LOC-04: quotaTracker.getKeyQuotaInfo produces English statusText in EN mode and protects key confidentiality', () => {
  const key = 'SECRET_QUOTA_KEY_LOC04';
  const enReady = quotaTracker.getKeyQuotaInfo(key, 'en');
  assert.equal(enReady.statusText, '100% Ready');
  assert.equal(enReady.statusText.includes('Sẵn sàng'), false);

  quotaTracker.recordGemini429(key, 30);
  const enPaused = quotaTracker.getKeyQuotaInfo(key, 'en');
  assert.match(enPaused.statusText, /^Cooldown/);
  const viPaused = quotaTracker.getKeyQuotaInfo(key, 'vi');
  assert.match(viPaused.statusText, /^Tạm dừng/);
});

test('LOC-05: repository user-facing validation errors & default titles honor runtime language', async () => {
  await resetTestDatabase();
  await localeStoreMod.useLocaleStore.getState().setAppLanguage('en');

  await assert.rejects(() => repo.createUserTopic('   '), /Topic name cannot be empty/);
  await assert.rejects(() => repo.addUserCustomField('   '), /Field name cannot be empty/);

  const enSession = await repo.createAiChatSession('  ');
  assert.equal(enSession.title, 'New Conversation');

  await localeStoreMod.useLocaleStore.getState().setAppLanguage('vi');
  await assert.rejects(() => repo.createUserTopic('   '), /Tên chủ đề không được để trống/);
  const viSession = await repo.createAiChatSession('  ');
  assert.equal(viSession.title, 'Hội thoại mới');
});

test('LOC-06: domain/topic/scenario/phrase/offlinePhrase constants localize cleanly in EN while preserving .vi', () => {
  assert.equal(fieldsMod.getField('it', undefined, 'en').label, 'Information Technology');
  assert.equal(topicsMod.getTopic('work', 'en').label, 'Workplace');
  assert.equal(topicsMod.getTopic('work', 'vi').label, 'Công sở');
  const firstScenario = scenariosMod.SCENARIOS[0];
  assert.ok(scenariosMod.getScenarioTitle(firstScenario, 'en').length > 0);
  assert.notEqual(scenariosMod.getScenarioTitle(firstScenario, 'en'), firstScenario.title);
  assert.ok(phrasesMod.getRandomPhrase('idle', 'en').length > 0);
  assert.ok(offlinePhrasesMod.OFFLINE_PHRASES.every((p) => p.en && p.vi && p.tw));
});

test('LOC-07: FieldScreen, ConfirmCard, FlashCard, MoveTopicModal, ConversationScreen, AiChatScreen label or gate .vi intentionally in EN mode', () => {
  const paths = [
    'src/screens/FieldScreen.tsx',
    'src/components/ConfirmCard.tsx',
    'src/components/FlashCard.tsx',
    'src/components/MoveTopicModal.tsx',
    'src/screens/ConversationScreen.tsx',
  ];
  for (const rel of paths) {
    const src = fs.readFileSync(path.join(projectRoot, rel), 'utf8');
    assert.ok(src.includes('viGlossInline'), `${rel} must explicitly label intentional VI glosses in EN mode`);
  }
  const aiChatSrc = fs.readFileSync(path.join(projectRoot, 'src/screens/AiChatScreen.tsx'), 'utf8');
  assert.ok(aiChatSrc.includes('enMeaning') && aiChatSrc.includes('viGlossInline'));
});

test('LOC-08: QuestScreen, SpeakPractice, VoiceButton, WordContextModal keep EN chrome intact', () => {
  const speakSrc = fs.readFileSync(path.join(projectRoot, 'src/components/SpeakPractice.tsx'), 'utf8');
  assert.ok(speakSrc.includes("t('components.speakDoneBtn'"));
  assert.ok(speakSrc.includes("t('services.recorderTooShort')"));
  assert.ok(speakSrc.includes("t('services.recorderSttUnavailable')"));

  const questCardSrc = fs.readFileSync(path.join(projectRoot, 'src/components/QuestCard.tsx'), 'utf8');
  assert.ok(questCardSrc.includes("const showOptionVi = appLanguage === 'vi'"));

  const questScreenSrc = fs.readFileSync(path.join(projectRoot, 'src/screens/QuestScreen.tsx'), 'utf8');
  assert.ok(questScreenSrc.includes('isSubmittingAnswerRef'), 'Double-submit lock must protect FSRS recordAnswer');
});

test('LOC-09: notifications schedule English copy when appLanguage=en and keep strict routing', async () => {
  await resetTestDatabase();
  mockState.scheduledNotifications.length = 0;
  await localeStoreMod.useLocaleStore.getState().setAppLanguage('en');
  await repo.insertVocabulary({
    original_term: 'Deploy',
    tw_term: '部署',
    tw_traditional: '部署',
    pinyin: 'bù shǔ',
    vi: 'Triển khai',
    category: 'it',
    scope: 'domain',
    kind: 'term',
    topic: 'work',
    context_sentence: '部署系統',
  });
  await notificationsMod.scheduleEveningQuest();
  const notif = mockState.scheduledNotifications.find((n) => n.content?.data?.type === 'evening_quest');
  assert.ok(notif);
  assert.equal(notif.content.title, enDict.notifications.eveningTitle);
  assert.equal(/[ăâêôơưđảãạằắẳẵặầấẩẫậẻẽẹềếểễệỉĩịỏõọồốổỗộờớởỡợủũụừứửữựỳỷỹỵ]/i.test(notif.content.title), false);
});

test('LOC-10: translation format helpers honor runtime EN/VI switch cleanly', async () => {
  await localeStoreMod.useLocaleStore.getState().setAppLanguage('en');
  assert.equal(i18nMod.t('common.viGlossInline', { vi: 'Triển khai' }), 'Vietnamese: Triển khai');
  await localeStoreMod.useLocaleStore.getState().setAppLanguage('vi');
  assert.equal(i18nMod.t('common.viGlossInline', { vi: 'Triển khai' }), 'Triển khai');
});

// ═══════════════════════════════════════════════════════════════════════════════
// GROUP 3: AI PROMPT, SCHEMA, CACHE & OUTPUT AUDIT TESTS (AI-LOC-01 .. AI-LOC-08)
// ═══════════════════════════════════════════════════════════════════════════════

test('AI-LOC-01: all prompt builders emit English instructions without Vietnamese directives when lang=en', () => {
  const viUniqueRe = /[ăâêôơưđảãạằắẳẵặầấẩẫậẻẽẹềếểễệỉĩịỏõọồốổỗộờớởỡợủũụừứửữựỳỷỹỵ]/i;
  const prompts = [
    aiPrompts.getDefaultSystemInstruction('en'),
    aiPrompts.buildTranscribeSpeechInstruction('en', 'zh', false),
    aiPrompts.buildProcessAudioSpeechPrompt('en', false),
    aiPrompts.buildAnalyzeTextPrompt({
      lang: 'en',
      fieldKey: 'it',
      fieldLabel: 'Information Technology',
      fieldPrompt: 'Software Engineering',
      trimmedInput: 'We need to deploy the build',
      inputToAnalyze: 'We need to deploy the build',
      isSingleWordOrShort: false,
      topicsListDesc: 'work, daily',
    }),
    aiPrompts.buildAnalyzeChunksPrompt('en', '請幫忙部署系統', ['請幫忙', '部署系統']),
    aiPrompts.buildWordContextPrompt('en', '部署', '請幫忙部署系統'),
    aiPrompts.buildClassifyTopicPrompt('en', '部署系統', 'deploy', 'work, daily'),
    aiPrompts.buildAiChatFlashSystem('en', ''),
    aiPrompts.buildAiChatFlashUserPrompt('en', '', 'How do I politely decline overtime?'),
    aiPrompts.buildAiChatReasoningPass1System('en', ''),
    aiPrompts.buildAiChatReasoningPass1Prompt('en', '', 'How do I politely decline overtime?'),
    aiPrompts.buildAiChatReasoningPass2System('en'),
    aiPrompts.buildAiChatReasoningPass2Prompt('en', 'How do I politely decline overtime?', 'draft'),
    aiPrompts.buildInstantTranslationPrompt({
      lang: 'en',
      sender: 'me',
      fieldLabel: 'Information Technology',
      fieldPrompt: 'Software',
      trimmed: 'We should merge this PR',
      eligibleContext: [],
      register: 'polite',
      corrections: [],
    }),
    aiPrompts.buildBackgroundPass2Prompt('en', '我們把這個 PR 合併吧', 'We should merge this PR', 'IT'),
    aiPrompts.buildConversationTurnSttPrompt('en', 'partner'),
    aiPrompts.buildConversationTurnPrompt({
      lang: 'en',
      sender: 'partner',
      spokenText: '可以幫我看一下嗎？',
      fieldKey: 'it',
      fieldLabel: 'Information Technology',
      fieldPrompt: 'Software',
      isShortTurn: false,
      corrections: [],
    }),
    aiPrompts.buildFullDialogueScenarioPrompt({
      lang: 'en',
      scenarioPrompt: 'Ordering boba tea',
      topic: 'food',
      corrections: [],
    }),
    aiPrompts.buildDialogueTurnPrompt('en', 'Ordering boba tea', 'Partner: Welcome'),
    aiPrompts.buildDistractorsPrompt('en', 'Software', '0. Deploy = 部署'),
    aiPrompts.buildSuggestTermsPrompt('en', 'Software', 5, ''),
  ];
  for (const [idx, p] of prompts.entries()) {
    assert.equal(viUniqueRe.test(p), false, `Prompt index ${idx} leaked Vietnamese chars in EN mode: ${p.slice(0, 120)}`);
  }
});

test('AI-LOC-02: buildAiChatResponseSchema(en) uses English schema descriptions and exposes en field', () => {
  const schema = api.buildAiChatResponseSchema('en');
  const json = JSON.stringify(schema);
  assert.equal(/[ăâêôơưđảãạằắẳẵặầấẩẫậẻẽẹềếểễệỉĩịỏõọồốổỗộờớởỡợủũụừứửữựỳỷỹỵ]/i.test(json), false);
  assert.equal(/Phiên âm|Vai trò|Tuyệt đối/.test(json), false);
  assert.ok(schema.properties.en);
});

test('AI-LOC-03: sendAiChatMessage Flash (en) sends English schema & preserves en/metadata & zero-bloat', async () => {
  await resetTestDatabase();
  await setupMockKey();
  const capturedBodies = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    const u = String(url);
    if (u.includes('/v1beta/models?')) return okModelsRes();
    capturedBodies.push(JSON.parse(init.body));
    return jsonRes({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              content: 'To say "I am on my way" naturally in Taiwan, say:',
              tw: '我現在過去。',
              pinyin: 'wǒ xiàn zài guò qù.',
              en: 'I am heading over right now.',
              vi: 'Bây giờ tôi qua ngay.',
              explanation: '',
              phrase_role: 'recommended',
            }),
          }],
        },
      }],
    });
  });

  const reply = await api.sendAiChatMessage('How do I say I am on my way?', [], [], 'flash', 'en');
  assert.equal(reply.tw, '我現在過去。');
  assert.equal(reply.en, 'I am heading over right now.');
  assert.ok(reply.metadata && JSON.parse(reply.metadata).en === 'I am heading over right now.');
  const schemaSent = JSON.stringify(capturedBodies[0].generationConfig.responseSchema);
  assert.equal(/Phiên âm|Vai trò/.test(schemaSent), false);
  api.setGeminiFetchOverrideForTest(undefined);
});

test('AI-LOC-04: sendAiChatMessage Reasoning (en) serializes primary en + variations[].en cleanly in metadata', async () => {
  await resetTestDatabase();
  await setupMockKey();
  let callIndex = 0;
  const capturedSchemas = [];
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    if (String(url).includes('/v1beta/models?')) return okModelsRes();
    callIndex += 1;
    const body = JSON.parse(init.body);
    capturedSchemas.push(body.generationConfig?.responseSchema);
    if (callIndex === 1) {
      return jsonRes({ candidates: [{ content: { parts: [{ text: JSON.stringify({ draft: 'Use 我先去忙了 for polite exit.' }) }] } }] });
    }
    return jsonRes({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              audit_notes: 'All Taiwan Traditional Chinese verified.',
              thought_summary: 'Polite everyday leave-taking phrase used with coworkers.',
              content: 'A natural way to step away politely in Taiwan:',
              primary_phrase: {
                tw: '不好意思，我先失陪一下。',
                pinyin: 'bù hǎo yì si, wǒ xiān shī péi yí xià.',
                en: 'Excuse me, I need to step away for a moment.',
                vi: 'Xin lỗi, tôi xin phép ra ngoài một lát.',
                explanation: 'Softens departure with 不好意思.',
                role: 'recommended',
              },
              variations: [
                {
                  tw: '我先去忙囉。',
                  pinyin: 'wǒ xiān qù máng luo.',
                  en: 'I am going to get back to work now.',
                  vi: 'Tôi đi làm việc tiếp đây.',
                  tag: 'Peer / Colleague Context',
                },
              ],
              key_words: [{ word: '失陪', pinyin: 'shī péi', meaning: 'to excuse oneself politely' }],
              cultural_insight: 'Adding 一下 softens requests.',
            }),
          }],
        },
      }],
    });
  });

  const reply = await api.sendAiChatMessage('How do I step out of a meeting politely?', [], [], 'reasoning', 'en');
  const meta = JSON.parse(reply.metadata);
  assert.equal(meta.en, 'Excuse me, I need to step away for a moment.');
  assert.equal(meta.variations[0].en, 'I am going to get back to work now.');
  assert.equal(/Nhật ký kiểm định/.test(JSON.stringify(capturedSchemas[1])), false);
  api.setGeminiFetchOverrideForTest(undefined);
});

test('AI-LOC-05: instant/bg caches stay strictly isolated between en and vi locales', async () => {
  await resetTestDatabase();
  await setupMockKey();
  let calls = 0;
  api.setGeminiFetchOverrideForTest(async (url, init) => {
    if (String(url).includes('/v1beta/models?')) return okModelsRes();
    calls += 1;
    const isEnPrompt = JSON.stringify(init.body).includes('Selected industry field');
    return jsonRes({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              topic: 'work',
              translation_tw: '我先檢查一下伺服器',
              pinyin: 'wǒ xiān jiǎn chá yí xià sì fú qì',
              translation_vi: 'Tôi kiểm tra máy chủ chút',
              translation_en: isEnPrompt ? 'Let me check the server first (EN call)' : 'Let me check the server first (VI call)',
              chunks: ['我先檢查', '一下', '伺服器'],
            }),
          }],
        },
      }],
    });
  });

  const enRes1 = await api.translateInstantFirstPass('Let me inspect the production node first', 'me', 'it', { lang: 'en' });
  const enRes2 = await api.translateInstantFirstPass('Let me inspect the production node first', 'me', 'it', { lang: 'en' });
  const viRes = await api.translateInstantFirstPass('Let me inspect the production node first', 'me', 'it', { lang: 'vi' });
  assert.equal(enRes1.translation_en, enRes2.translation_en);
  assert.notEqual(enRes1.translation_en, viRes.translation_en);
  assert.equal(calls, 2);
  api.setGeminiFetchOverrideForTest(undefined);
});

test('AI-LOC-06: full dialogue fallback in EN uses English explanation fallback', async () => {
  await resetTestDatabase();
  await setupMockKey();
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/v1beta/models?')) return okModelsRes();
    return jsonRes({
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              user_role_name: 'Customer',
              partner_role_name: 'Barista',
              turns: [{
                character_name: 'Barista',
                character_tw: '請問要喝什麼？',
                character_pinyin: 'qǐng wèn yào hē shén me?',
                character_vi: 'Bạn muốn uống gì?',
                character_en: 'What would you like to drink?',
                options: [
                  { tw: '我要一杯半糖少冰的珍珠奶茶。', pinyin: 'wǒ yào yì bēi bàn táng shǎo bīng de zhēn zhū nǎi chá.', vi: 'Cho tôi một ly trà sữa trân châu nửa đường ít đá.', en: 'Half sugar less ice boba milk tea, please.' },
                  { tw: '隨便。', pinyin: 'suí biàn.', vi: 'Tùy.', en: 'Whatever.' },
                  { tw: '給我水。', pinyin: 'gěi wǒ shuǐ.', vi: 'Cho nước.', en: 'Give water.' },
                ],
                is_final: true,
              }],
            }),
          }],
        },
      }],
    });
  });

  const turns = await api.generateFullDialogueScenario('Order boba tea', 'food', 'Customer', 'en');
  assert.equal(turns.length, 1);
  assert.equal(turns[0].character_en, 'What would you like to drink?');
  api.setGeminiFetchOverrideForTest(undefined);
});

test('AI-LOC-07: generateQuests in EN never creates tw_to_vi cards and preserves Traditional Chinese', async () => {
  await resetTestDatabase();
  await setupMockKey();
  api.setGeminiFetchOverrideForTest(async (url) => {
    if (String(url).includes('/v1beta/models?')) return okModelsRes();
    return jsonRes({ candidates: [{ content: { parts: [{ text: JSON.stringify({ items: [{ i: 0, wrong: ['服务器', '資料庫', '快取'] }] }) }] } }] });
  });

  const quests = await api.generateQuests(
    [{ original_term: 'Deploy', tw_traditional: '部署', pinyin: 'bù shǔ', vi: 'Triển khai' }],
    'it',
    'en'
  );
  assert.equal(quests.length, 1);
  assert.notEqual(quests[0].kind, 'tw_to_vi');
  assert.ok(!quests[0].options.includes('服务器'), 'Simplified Chinese distractor must be normalized or rejected');
  api.setGeminiFetchOverrideForTest(undefined);
});

test('AI-LOC-08: async race guards & vocabulary save in EN preserve session integrity and original_term English', () => {
  const aiChatSrc = fs.readFileSync(path.join(projectRoot, 'src/screens/AiChatScreen.tsx'), 'utf8');
  assert.ok(aiChatSrc.includes('activeSessionIdRef.current === targetSessionId'));
  assert.ok(aiChatSrc.includes('skipNextLoadSessionIdRef'));
  assert.ok(aiChatSrc.includes('metaEn || tw'));

  const fieldSrc = fs.readFileSync(path.join(projectRoot, 'src/screens/FieldScreen.tsx'), 'utf8');
  const fieldCtrlSrc = fs.readFileSync(path.join(projectRoot, 'src/services/fieldSuggestionsController.ts'), 'utf8');
  assert.ok(fieldSrc.includes('FieldSuggestionRequestManager') && fieldSrc.includes('executeFieldSuggestionLoad'));
  assert.ok(fieldCtrlSrc.includes('manager.isLatest(id)') && fieldCtrlSrc.includes('new AbortController()'));

  const convSrc = fs.readFileSync(path.join(projectRoot, 'src/screens/ConversationScreen.tsx'), 'utf8');
  assert.ok(convSrc.includes('activeSessionIdRef.current === targetSessionId'));
});
