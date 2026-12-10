import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compileSitModules,
  loadCompiled,
  resetTestDatabase,
  mockState,
} from './helpers.mjs';

compileSitModules();

test('SIT-03: Closed learning loop (insert/dedup -> due -> offline quiz -> FSRS -> analytics -> weak-topic -> cascade delete)', async () => {
  const { rawDb } = await resetTestDatabase();
  const repo = loadCompiled('src/database/repository.js');
  const fsrs = loadCompiled('src/services/fsrs.js');
  const offlineQuiz = loadCompiled('src/services/offlineQuiz.js');
  const analyticsRepo = loadCompiled('src/database/analyticsRepo.js');
  const pronRepo = loadCompiled('src/database/pronunciationRepo.js');

  // Assert zero network calls throughout offline learning loop
  let networkCalls = 0;
  mockState.fetchHandler = async () => {
    networkCalls += 1;
    throw new Error('Offline learning loop must make zero outbound HTTP calls');
  };

  // 1. Insert 6 domain terms across 2 topics + verify 4-tuple deduplication preserves FSRS state
  const sampleItems = [
    { original_term: 'Container', tw_traditional: '容器', pinyin: 'róng qì', vi: 'Vùng chứa', topic: 'd_it', category: 'it' },
    { original_term: 'Database', tw_traditional: '資料庫', pinyin: 'zī liào kù', vi: 'Cơ sở dữ liệu', topic: 'd_it', category: 'it' },
    { original_term: 'Server', tw_traditional: '伺服器', pinyin: 'sì fú qì', vi: 'Máy chủ', topic: 'd_it', category: 'it' },
    { original_term: 'Clinic', tw_traditional: '診所', pinyin: 'zhěn suǒ', vi: 'Phòng khám', topic: 'd_medical', category: 'medical' },
    { original_term: 'Prescription', tw_traditional: '處方箋', pinyin: 'chǔ fāng jiān', vi: 'Đơn thuốc', topic: 'd_medical', category: 'medical' },
  ];

  const inserted = [];
  for (const s of sampleItems) {
    const row = await repo.insertVocabulary({
      original_term: s.original_term,
      tw_term: s.tw_traditional,
      tw_traditional: s.tw_traditional,
      pinyin: s.pinyin,
      vi: s.vi,
      category: s.category,
      context_sentence: s.tw_traditional,
      scope: 'domain',
      kind: 'term',
      topic: s.topic,
    });
    inserted.push(row);
  }

  // Re-insert Container with different case/spacing -> 4-tuple dedup keeps exact same ID
  const dupContainer = await repo.insertVocabulary({
    original_term: '  container ',
    tw_term: '容器',
    tw_traditional: '容器',
    pinyin: 'róng qì',
    vi: 'Vùng chứa',
    category: 'it',
    context_sentence: '容器',
    scope: 'domain',
    kind: 'term',
    topic: 'd_it',
  });
  assert.equal(dupContainer.id, inserted[0].id, '4-tuple identity must deduplicate and preserve original vocab ID');

  // Record pronunciation attempt linked to Container
  await pronRepo.insertPronunciationAttempt({
    vocab_id: inserted[0].id,
    target_tw: '容器',
    transcribed_tw: '容器',
    stt_source: 'local',
    score: 92,
    radar_json: JSON.stringify({ score: 92 }),
  });

  // 2. Verify initial due counts match identically across repo & analytics
  const dueBefore = await repo.getDueVocabularyCount('domain');
  const statsBefore = await repo.getTotalStats('domain');
  const dashBefore = await analyticsRepo.getAnalyticsDashboard('domain');
  assert.equal(dueBefore, 5);
  assert.equal(statsBefore.due, dueBefore);
  assert.equal(dashBefore.totals.due, dueBefore);

  // 3. Build offline review quests (0 network calls) & record FSRS + quest history
  const dueList = await repo.getDueVocabulary(10, 'domain');
  const allDomain = await repo.getAllVocabulary('domain');
  const quests = await offlineQuiz.buildOfflineReviewSessionQuests(
    'domain',
    dueList,
    allDomain,
    'it',
    repo.updateVocabularyDistractors
  );
  assert.equal(quests.length, 5);
  assert.equal(networkCalls, 0, 'Offline quiz builder must perform zero network calls');

  // Answer d_medical items incorrectly (triggers FSRS Again + quest_history is_correct=0), d_it items Easy
  for (let i = 0; i < dueList.length; i++) {
    const v = dueList[i];
    const isMed = v.topic === 'd_medical';
    const rating = isMed ? 'again' : 'easy';
    await fsrs.recordAnswer(v.id, !isMed, 1500, rating);
    await repo.insertQuestHistory({
      vocab_id: v.id,
      quest_type: 'multiple_choice',
      answer_given: isMed ? 1 : quests[i].correct_index,
      correct_index: quests[i].correct_index,
      is_correct: !isMed,
      time_taken_ms: 1500,
    });
  }
  // Extra misses on Clinic (d_medical) so topic reaches >= MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION (3) and ranks top missed
  await fsrs.recordAnswer(inserted[3].id, false, 1200, 'again');
  await repo.insertQuestHistory({
    vocab_id: inserted[3].id,
    quest_type: 'multiple_choice',
    answer_given: 0,
    correct_index: 1,
    is_correct: false,
    time_taken_ms: 1200,
  });
  await repo.recordQuestCompletion(true);

  // 4. Verify post-answer due parity, analytics accuracy, weakest topic recommendation & missed vs FSRS lapses
  const dueAfter = await repo.getDueVocabularyCount('domain');
  const statsAfter = await repo.getTotalStats('domain');
  const dashAfter = await analyticsRepo.getAnalyticsDashboard('domain');
  assert.equal(dueAfter, 2, 'Only the 2 incorrect d_medical items remain due');
  assert.equal(statsAfter.due, dueAfter);
  assert.equal(dashAfter.totals.due, dueAfter);
  assert.equal(dashAfter.recommendation.kind, 'weakest_topic');
  assert.equal(dashAfter.recommendation.topic, 'd_medical');
  assert.ok(dashAfter.recommendation.sampleAttempts >= analyticsRepo.MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION);

  const topMissed = dashAfter.frequentlyMissed[0];
  assert.equal(topMissed.vocabId, inserted[3].id);
  assert.equal(topMissed.missedCount, 2, 'Two incorrect quest_history entries recorded for Clinic');

  // CTA returns weak-topic vocabulary cleanly
  const practicePack = await analyticsRepo.getTopicVocabularyForPractice('d_medical', 'domain', 5, true);
  assert.equal(practicePack.items.length, 2);

  // 5. Cascade deletion check on Container (pronunciation_attempts, fsrs_state, quest_history)
  await repo.deleteVocabulary(inserted[0].id);
  const pronLeft = rawDb.prepare(`SELECT COUNT(*) AS cnt FROM pronunciation_attempts WHERE vocab_id = ?`).get(inserted[0].id);
  const fsrsLeft = rawDb.prepare(`SELECT COUNT(*) AS cnt FROM fsrs_state WHERE vocab_id = ?`).get(inserted[0].id);
  const histLeft = rawDb.prepare(`SELECT COUNT(*) AS cnt FROM quest_history WHERE vocab_id = ?`).get(inserted[0].id);
  assert.equal(pronLeft.cnt, 0);
  assert.equal(fsrsLeft.cnt, 0);
  assert.equal(histLeft.cnt, 0);
});
