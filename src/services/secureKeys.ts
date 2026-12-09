import * as SecureStore from 'expo-secure-store';

export interface SecureStorageAdapter {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

export interface LegacyKeySource {
  getLegacyKeys(): Promise<string[]>;
  clearLegacyKeys(): Promise<void>;
}

export interface SecureKeyEntryMeta {
  id: string;
  label?: string;
}

export interface SecureMigrationResult {
  keys: string[];
  migratedCount: number;
  error: string | null;
}

const KEY_INDEX_STORAGE_KEY = 'daidai_gemini_key_index';
const KEY_ENTRY_PREFIX = 'daidai_gemini_key_';
const LOCAL_GPU_TOKEN_KEY = 'daidai_local_gpu_token';

const defaultStorageAdapter: SecureStorageAdapter = {
  getItemAsync: (key) => SecureStore.getItemAsync(key),
  setItemAsync: (key, value) => SecureStore.setItemAsync(key, value),
  deleteItemAsync: (key) => SecureStore.deleteItemAsync(key),
};

let lastMigrationError: string | null = null;

export function getLastSecureStoreError(): string | null {
  return lastMigrationError;
}

function makeKeyId(index: number): string {
  return `k_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 7)}`;
}

async function readKeyIndex(storage: SecureStorageAdapter): Promise<SecureKeyEntryMeta[]> {
  const raw = await storage.getItemAsync(KEY_INDEX_STORAGE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (item): item is SecureKeyEntryMeta =>
      Boolean(item && typeof item.id === 'string' && item.id.length > 0)
  );
}

/**
 * Read all Gemini API keys from SecureStore in preserved user order.
 */
export async function getSecureGeminiKeys(
  storage: SecureStorageAdapter = defaultStorageAdapter
): Promise<string[]> {
  const metaList = await readKeyIndex(storage);
  if (metaList.length === 0) return [];

  const keys: string[] = [];
  for (const meta of metaList) {
    const val = await storage.getItemAsync(`${KEY_ENTRY_PREFIX}${meta.id}`);
    const trimmed = val?.trim();
    if (trimmed) {
      keys.push(trimmed);
    }
  }
  return keys;
}

/**
 * Store each Gemini API key separately in SecureStore and verify every write by readback.
 */
export async function saveSecureGeminiKeys(
  keys: string[],
  storage: SecureStorageAdapter = defaultStorageAdapter,
  labels?: Record<string, string>
): Promise<void> {
  const normalized = Array.from(
    new Set(keys.map((k) => k.trim()).filter(Boolean))
  );

  const existingMeta = await readKeyIndex(storage).catch(() => []);
  const existingValueToMeta = new Map<string, SecureKeyEntryMeta>();
  for (const meta of existingMeta) {
    const val = await storage.getItemAsync(`${KEY_ENTRY_PREFIX}${meta.id}`).catch(() => null);
    if (val?.trim()) {
      existingValueToMeta.set(val.trim(), meta);
    }
  }

  const nextMeta: SecureKeyEntryMeta[] = [];
  const writtenIds = new Set<string>();

  for (let i = 0; i < normalized.length; i++) {
    const keyVal = normalized[i];
    const reused = existingValueToMeta.get(keyVal);
    const id = reused?.id ?? makeKeyId(i);
    const entryStorageKey = `${KEY_ENTRY_PREFIX}${id}`;

    await storage.setItemAsync(entryStorageKey, keyVal);
    const verified = await storage.getItemAsync(entryStorageKey);
    if (verified !== keyVal) {
      throw new Error(
        `SecureStore readback verification failed for key slot #${i + 1}.`
      );
    }

    writtenIds.add(id);
    const label = labels?.[keyVal] ?? reused?.label;
    nextMeta.push(label ? { id, label } : { id });
  }

  const serializedIndex = JSON.stringify(nextMeta);
  await storage.setItemAsync(KEY_INDEX_STORAGE_KEY, serializedIndex);
  const verifiedIndexRaw = await storage.getItemAsync(KEY_INDEX_STORAGE_KEY);
  if (verifiedIndexRaw !== serializedIndex) {
    throw new Error('SecureStore readback verification failed for key index.');
  }

  // Remove orphaned slots only after the new index has been verified
  for (const oldMeta of existingMeta) {
    if (!writtenIds.has(oldMeta.id)) {
      await storage.deleteItemAsync(`${KEY_ENTRY_PREFIX}${oldMeta.id}`).catch(() => {});
    }
  }
}

/**
 * Migrate legacy plaintext keys from SQLite to SecureStore.
 * Legacy SQLite keys are cleared ONLY after SecureStore write + readback verification succeed.
 * Never falls back to returning plaintext SQLite keys if migration fails.
 */
export async function loadAndMigrateGeminiKeys(
  legacySource: LegacyKeySource,
  storage: SecureStorageAdapter = defaultStorageAdapter
): Promise<SecureMigrationResult> {
  lastMigrationError = null;

  let existingSecure: string[] = [];
  try {
    existingSecure = await getSecureGeminiKeys(storage);
  } catch (err: any) {
    lastMigrationError =
      err?.message || 'SecureStore is unavailable on this device.';
    return { keys: [], migratedCount: 0, error: lastMigrationError };
  }

  let legacyKeys: string[] = [];
  try {
    legacyKeys = (await legacySource.getLegacyKeys())
      .map((k) => k.trim())
      .filter(Boolean);
  } catch {
    // Legacy table may be empty/unavailable; proceed with SecureStore keys
    return { keys: existingSecure, migratedCount: 0, error: null };
  }

  if (legacyKeys.length === 0) {
    return { keys: existingSecure, migratedCount: 0, error: null };
  }

  const merged = Array.from(new Set([...existingSecure, ...legacyKeys]));
  try {
    await saveSecureGeminiKeys(merged, storage);
    const verifiedKeys = await getSecureGeminiKeys(storage);
    const allPresent = merged.every((k) => verifiedKeys.includes(k));
    if (!allPresent) {
      throw new Error('SecureStore post-migration verification mismatch.');
    }
    await legacySource.clearLegacyKeys();
    return {
      keys: verifiedKeys,
      migratedCount: legacyKeys.length,
      error: null,
    };
  } catch (err: any) {
    // Preserve legacy SQLite keys untouched on failure; never return plaintext fallback
    lastMigrationError =
      err?.message ||
      'Failed to migrate API keys into SecureStore. Plaintext fallback is disabled.';
    return {
      keys: existingSecure,
      migratedCount: 0,
      error: lastMigrationError,
    };
  }
}

/**
 * Store optional Local GPU Server Bearer token in SecureStore with readback verification.
 */
export async function saveLocalGpuToken(
  token: string,
  storage: SecureStorageAdapter = defaultStorageAdapter
): Promise<void> {
  const trimmed = token.trim();
  if (!trimmed) {
    await storage.deleteItemAsync(LOCAL_GPU_TOKEN_KEY);
    return;
  }
  await storage.setItemAsync(LOCAL_GPU_TOKEN_KEY, trimmed);
  const verified = await storage.getItemAsync(LOCAL_GPU_TOKEN_KEY);
  if (verified !== trimmed) {
    throw new Error('SecureStore readback verification failed for Local GPU token.');
  }
}

export async function getLocalGpuToken(
  storage: SecureStorageAdapter = defaultStorageAdapter
): Promise<string> {
  try {
    const val = await storage.getItemAsync(LOCAL_GPU_TOKEN_KEY);
    return val?.trim() ?? '';
  } catch {
    return '';
  }
}
