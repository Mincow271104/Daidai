import fs from 'node:fs';
import Module from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

export const projectRoot = path.resolve(import.meta.dirname, '..', '..');

let compiledDir = null;
let installedHook = false;

export const mockState = {
  dbAdapter: null,
  rawDb: null,
  secureStore: new Map(),
  scheduledNotifications: [],
  notificationPermGranted: true,
  tempFsRoot: fs.mkdtempSync(path.join(os.tmpdir(), 'daidai-sit-fs-')),
  fetchHandler: async () => {
    throw new Error('Unexpected outbound fetch in offline test');
  },
  notificationsApi: {
    SchedulableTriggerInputTypes: {
      DATE: 'date',
      DAILY: 'daily',
      TIME_INTERVAL: 'timeInterval',
    },
    setNotificationHandler: () => {},
    requestPermissionsAsync: async () => ({
      status: mockState.notificationPermGranted ? 'granted' : 'denied',
    }),
    scheduleNotificationAsync: async (reqObj) => {
      const id = `notif_${mockState.scheduledNotifications.length + 1}`;
      mockState.scheduledNotifications.push({
        identifier: id,
        content: reqObj.content,
        trigger: reqObj.trigger,
      });
      return id;
    },
    getAllScheduledNotificationsAsync: async () => [...mockState.scheduledNotifications],
    cancelScheduledNotificationAsync: async (id) => {
      mockState.scheduledNotifications = mockState.scheduledNotifications.filter(
        (n) => n.identifier !== id
      );
    },
  },
};

export function createSqliteAdapter(sqliteDb) {
  return {
    async execAsync(sql) {
      sqliteDb.exec(sql);
    },
    async runAsync(sql, params = []) {
      const info = sqliteDb.prepare(sql).run(...params);
      return {
        changes: Number(info.changes ?? 0),
        lastInsertRowId: Number(info.lastInsertRowid ?? 0),
      };
    },
    async getAllAsync(sql, params = []) {
      return sqliteDb.prepare(sql).all(...params);
    },
    async getFirstAsync(sql, params = []) {
      const row = sqliteDb.prepare(sql).get(...params);
      return row === undefined ? null : row;
    },
    async withTransactionAsync(task) {
      sqliteDb.exec('BEGIN IMMEDIATE');
      try {
        await task();
        sqliteDb.exec('COMMIT');
      } catch (err) {
        try {
          sqliteDb.exec('ROLLBACK');
        } catch {
          // ignore if already rolled back
        }
        throw err;
      }
    },
  };
}

export function compileSitModules(extraFiles = []) {
  if (compiledDir) return compiledDir;

  compiledDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daidai-sit-compile-'));
  const files = [
    'src/utils/keyFingerprint.ts',
    'src/utils/vocabNormalize.ts',
    'src/utils/similarity.ts',
    'src/utils/recorderLifecycle.ts',
    'src/utils/recorderController.ts',
    'src/utils/dialogueSummary.ts',
    'src/utils/wordContextUi.ts',
    'src/utils/aiChatUi.ts',
    'src/utils/shuffle.ts',
    'src/utils/pinyin.ts',
    'src/utils/notificationRouting.ts',
    'src/utils/appBootstrap.ts',
    'src/utils/backupRestoreFlow.ts',
    'src/utils/localeSettingsFlow.ts',
    'src/i18n/vi.ts',
    'src/i18n/en.ts',
    'src/i18n/format.ts',
    'src/i18n/runtime.ts',
    'src/i18n/index.ts',
    'src/theme/tokens.ts',
    'src/constants/offlinePhrases.ts',
    'src/constants/topics.ts',
    'src/constants/fields.ts',
    'src/constants/scenarios.ts',
    'src/constants/phrases.ts',
    'src/database/migrations.ts',
    'src/database/dueQueries.ts',
    'src/database/repository.ts',
    'src/database/analyticsRepo.ts',
    'src/database/pronunciationRepo.ts',
    'src/services/feedbackRelevance.ts',
    'src/services/backupService.ts',
    'src/services/diagnostics.ts',
    'src/services/validators.ts',
    'src/services/guardrails.ts',
    'src/services/conversationContext.ts',
    'src/services/modelCapabilities.ts',
    'src/services/fsrs.ts',
    'src/services/offlineQuiz.ts',
    'src/services/secureKeys.ts',
    'src/services/quotaTracker.ts',
    'src/services/geminiTransport.ts',
    'src/services/gpuDiscovery.ts',
    'src/services/notifications.ts',
    'src/services/aiPrompts.ts',
    'src/services/api.ts',
    'src/i18n/types.ts',
    'src/i18n/locale.ts',
    'src/store/fieldStore.ts',
    'src/store/localeStore.ts',
    'src/store/vocabularyStore.ts',
    'scripts/run-ai-eval.ts',
    ...extraFiles,
  ];

  execFileSync(
    process.execPath,
    [
      path.join(projectRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
      '--ignoreConfig',
      '--outDir',
      compiledDir,
      '--module',
      'commonjs',
      '--target',
      'es2022',
      '--esModuleInterop',
      '--skipLibCheck',
      ...files,
    ],
    { cwd: projectRoot, stdio: 'pipe' }
  );

  installRuntimeMocks();
  return compiledDir;
}

function installRuntimeMocks() {
  if (installedHook) return;
  installedHook = true;

  const projectReq = Module.createRequire(path.join(projectRoot, 'package.json'));
  const origLoad = Module._load;

  globalThis.fetch = async (url, init) => mockState.fetchHandler(url, init);

  Module._load = function (request, parent, isMain) {
    if (request === 'react-native') {
      return {
        NativeModules: { SourceCode: { scriptURL: null } },
        Platform: { OS: 'ios' },
        Alert: { alert: () => {} },
      };
    }
    if (request === 'react-native-get-random-values') return {};
    if (request === 'expo-sqlite') return {};
    if (request === 'expo-secure-store') {
      return {
        getItemAsync: async (k) => (mockState.secureStore.has(k) ? mockState.secureStore.get(k) : null),
        setItemAsync: async (k, v) => {
          mockState.secureStore.set(k, String(v));
        },
        deleteItemAsync: async (k) => {
          mockState.secureStore.delete(k);
        },
      };
    }
    if (request === 'expo-notifications') {
      return mockState.notificationsApi;
    }
    if (request === 'expo-file-system/legacy' || request === 'expo-file-system') {
      const cacheDir = path.join(mockState.tempFsRoot, 'cache') + path.sep;
      const docDir = path.join(mockState.tempFsRoot, 'documents') + path.sep;
      fs.mkdirSync(cacheDir, { recursive: true });
      fs.mkdirSync(docDir, { recursive: true });
      return {
        cacheDirectory: cacheDir,
        documentDirectory: docDir,
        EncodingType: { Base64: 'base64', UTF8: 'utf8' },
        FileSystemUploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
        uploadAsync: async (url, uri, opts = {}) => {
          const p = uri.replace(/^file:\/\//, '');
          const bytes = fs.readFileSync(p);
          const form = new FormData();
          form.append(
            opts.fieldName || 'audio',
            new Blob([bytes], { type: opts.mimeType || 'audio/m4a' }),
            path.basename(p)
          );
          if (opts.parameters && typeof opts.parameters === 'object') {
            for (const [k, v] of Object.entries(opts.parameters)) {
              form.append(k, String(v));
            }
          }
          const res = await fetch(url, {
            method: opts.httpMethod || 'POST',
            headers: opts.headers || {},
            body: form,
          });
          const body = await res.text();
          return { status: res.status, body };
        },
        getInfoAsync: async (uri) => {
          const p = uri.replace(/^file:\/\//, '');
          return { exists: fs.existsSync(p) };
        },
        readAsStringAsync: async (uri, opts) => {
          const p = uri.replace(/^file:\/\//, '');
          if (opts?.encoding === 'base64') {
            return fs.readFileSync(p).toString('base64');
          }
          return fs.readFileSync(p, 'utf8');
        },
        writeAsStringAsync: async (uri, content) => {
          const p = uri.replace(/^file:\/\//, '');
          fs.mkdirSync(path.dirname(p), { recursive: true });
          fs.writeFileSync(p, content, 'utf8');
        },
        deleteAsync: async (uri) => {
          const p = uri.replace(/^file:\/\//, '');
          if (fs.existsSync(p)) fs.unlinkSync(p);
        },
        copyAsync: async ({ from, to }) => {
          const pFrom = from.replace(/^file:\/\//, '');
          const pTo = to.replace(/^file:\/\//, '');
          fs.mkdirSync(path.dirname(pTo), { recursive: true });
          fs.copyFileSync(pFrom, pTo);
        },
      };
    }
    if (request === 'expo-audio') {
      return { AudioModule: { setAudioModeAsync: async () => {} } };
    }
    if (request === 'expo-speech') {
      return { getAvailableVoicesAsync: async () => [], stop: async () => {}, speak: () => {} };
    }
    if (request === 'expo-haptics') {
      return { selectionAsync: async () => {}, notificationAsync: async () => {}, NotificationFeedbackType: { Success: 's', Warning: 'w' } };
    }
    if (
      request.endsWith('database/schema') ||
      (request === './schema' && parent?.filename?.includes('database'))
    ) {
      return {
        getDatabase: () => {
          if (!mockState.dbAdapter) throw new Error('Test DB not initialized');
          return mockState.dbAdapter;
        },
        initDatabase: async () => {
          if (!mockState.dbAdapter) throw new Error('Test DB not initialized');
          const { runMigrations } = loadCompiled('src/database/migrations.js');
          await runMigrations(mockState.dbAdapter);
        },
      };
    }
    if (['ts-fsrs', 'uuid', 'zustand'].includes(request)) {
      return origLoad.call(this, projectReq.resolve(request), parent, isMain);
    }
    return origLoad.apply(this, arguments);
  };
}

export function loadCompiled(relJsPath) {
  const dir = compileSitModules();
  const req = Module.createRequire(import.meta.url);
  return req(path.join(dir, relJsPath));
}

export async function createIsolatedDb() {
  const rawDb = new DatabaseSync(':memory:');
  const db = createSqliteAdapter(rawDb);
  const { runMigrations } = loadCompiled('src/database/migrations.js');
  await runMigrations(db);
  return { db, rawDb };
}

export async function resetTestDatabase() {
  if (mockState.rawDb) {
    try {
      mockState.rawDb.close();
    } catch {
      // ignore
    }
  }
  mockState.rawDb = new DatabaseSync(':memory:');
  mockState.dbAdapter = createSqliteAdapter(mockState.rawDb);
  mockState.secureStore.clear();
  mockState.scheduledNotifications = [];
  mockState.notificationPermGranted = true;
  mockState.fetchHandler = async () => {
    throw new Error('Unexpected outbound fetch in offline test');
  };
  const { runMigrations } = loadCompiled('src/database/migrations.js');
  await runMigrations(mockState.dbAdapter);
  return { db: mockState.dbAdapter, rawDb: mockState.rawDb };
}

export function cleanupSitTempDirs() {
  try {
    if (fs.existsSync(mockState.tempFsRoot)) {
      fs.rmSync(mockState.tempFsRoot, { recursive: true, force: true });
    }
    if (compiledDir && fs.existsSync(compiledDir)) {
      fs.rmSync(compiledDir, { recursive: true, force: true });
    }
  } catch {
    // ignore cleanup failure on exit
  }
}

process.once('exit', cleanupSitTempDirs);
