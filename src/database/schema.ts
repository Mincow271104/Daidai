import * as SQLite from 'expo-sqlite';
import { runMigrations } from './migrations';

let db: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<void> | null = null;

export function getDatabase(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync('daidai.db');
  }
  return db;
}

export async function initDatabase(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = doInitDatabase().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}

async function doInitDatabase(): Promise<void> {
  const database = getDatabase();

  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);

  await runMigrations(database);

  // Dọn dẹp cache AI quá hạn 90 ngày và xóa cache đối thoại cũ để đảm bảo AI dịch mới chuẩn xác
  try {
    const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
    await database.runAsync(`DELETE FROM ai_cache WHERE created_at < ?;`, [ninetyDaysAgo]);
    await database.runAsync(`DELETE FROM ai_cache WHERE key LIKE 'instant_%' OR key LIKE 'conv_%';`);
  } catch (err) {
    console.warn('Clean ai_cache error:', err);
  }
}
