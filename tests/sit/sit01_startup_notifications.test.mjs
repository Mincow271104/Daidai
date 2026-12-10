import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compileSitModules,
  loadCompiled,
  resetTestDatabase,
  mockState,
} from './helpers.mjs';

compileSitModules();

test('SIT-01: App startup hydration, notification route resolution, duplicate suppression & pending queue', async () => {
  await resetTestDatabase();
  const repo = loadCompiled('src/database/repository.js');
  const { useFieldStore } = loadCompiled('src/store/fieldStore.js');
  const { getField } = loadCompiled('src/constants/fields.js');
  const {
    resolveNotificationRoute,
    createNotificationResponseRouter,
  } = loadCompiled('src/utils/notificationRouting.js');
  const {
    syncAllSmartNotifications,
    requestNotificationPermission,
  } = loadCompiled('src/services/notifications.js');

  // 1. Seed custom field & custom quest_time in SQLite, then simulate startup hydration sequence
  const custom = await repo.addUserCustomField('Semiconductor');
  await repo.setSetting('field', custom.key);
  await repo.setSetting('quest_time', '21:15');
  await repo.setNotificationSettings({
    eveningEnabled: true,
    streakEnabled: false,
    morningEnabled: true,
  });

  await useFieldStore.getState().load();
  assert.equal(useFieldStore.getState().loaded, true);
  assert.equal(useFieldStore.getState().field, custom.key);
  assert.equal(getField(useFieldStore.getState().field).label, 'Semiconductor');

  const permOk = await requestNotificationPermission();
  assert.equal(permOk, true);
  await syncAllSmartNotifications();

  const typesScheduled = mockState.scheduledNotifications.map((n) => n.content?.data?.type);
  assert.ok(typesScheduled.includes('evening_quest'), 'evening_quest must be scheduled');
  assert.ok(typesScheduled.includes('morning_phrase'), 'morning_phrase must be scheduled');
  assert.equal(typesScheduled.includes('streak_saver'), false, 'disabled streak_saver must not schedule');

  const eveningNotif = mockState.scheduledNotifications.find((n) => n.content?.data?.type === 'evening_quest');
  assert.equal(eveningNotif.trigger.date.getHours(), 21);
  assert.equal(eveningNotif.trigger.date.getMinutes(), 15);

  // 2. Notification route validation (valid, unknown, malformed)
  assert.equal(resolveNotificationRoute({ type: 'evening_quest' }), 'Quests');
  assert.equal(resolveNotificationRoute({ type: 'streak_saver' }), 'Quests');
  assert.equal(resolveNotificationRoute({ type: 'morning_phrase' }), 'Vocab');
  assert.equal(resolveNotificationRoute({ type: 'quota_warning' }), 'Home');
  assert.equal(resolveNotificationRoute({ type: 'unknown_future_type' }), null);
  assert.equal(resolveNotificationRoute(null), null);
  assert.equal(resolveNotificationRoute('evening_quest'), null);
  assert.equal(resolveNotificationRoute({ type: 123 }), null);

  // 3. Cold-start pending route queuing + duplicate notifId suppression
  let navReady = false;
  const visited = [];
  const router = createNotificationResponseRouter({
    isReady: () => navReady,
    navigate: (tab) => visited.push(tab),
  });

  router.handleResponse({
    notification: { request: { identifier: 'id_cold_1', content: { data: { type: 'morning_phrase' } } } },
  });
  assert.deepEqual(visited, [], 'Should queue route when NavigationContainer is not ready');
  assert.equal(router.getPendingRoute(), 'Vocab');

  // Duplicate response with same identifier is ignored
  router.handleResponse({
    notification: { request: { identifier: 'id_cold_1', content: { data: { type: 'evening_quest' } } } },
  });
  assert.equal(router.getPendingRoute(), 'Vocab');

  navReady = true;
  router.flushPendingRoute();
  assert.deepEqual(visited, ['Vocab']);
  router.flushPendingRoute();
  assert.deepEqual(visited, ['Vocab'], 'Flushing again must not navigate twice');

  // Foreground notification with malformed payload does not navigate
  router.handleResponse({
    notification: { request: { identifier: 'id_bad', content: { data: { type: 'invalid' } } } },
  });
  assert.deepEqual(visited, ['Vocab']);

  // Valid foreground notification navigates immediately
  router.handleResponse({
    notification: { request: { identifier: 'id_fg_2', content: { data: { type: 'quota_warning' } } } },
  });
  assert.deepEqual(visited, ['Vocab', 'Home']);
});
