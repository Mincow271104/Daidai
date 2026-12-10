import { getRuntimeAppLanguage, useRuntimeAppLanguage } from './runtime';
import { AppLanguage } from './types';
import { vi } from './vi';
import { en } from './en';

export { vi } from './vi';
export { en } from './en';
export * from './format';
export {
  APP_LANGUAGE_SETTING_KEY,
  DEFAULT_APP_LANGUAGE,
  SUPPORTED_APP_LANGUAGES,
  isSupportedAppLanguage,
  resolveAppLanguage,
} from './locale';
export type { AppLanguage, LocaleSetResult } from './locale';

type Leaves<T, Prefix extends string = ''> = {
  [K in keyof T]: T[K] extends string
    ? `${Prefix}${Extract<K, string>}`
    : Leaves<T[K], `${Prefix}${Extract<K, string>}.`>;
}[keyof T];

export type TranslationKey = Leaves<typeof vi>;

export type PluralBucket = {
  zero: string;
  one: string;
  other: string;
};

const DICTIONARIES: Record<AppLanguage, typeof vi> = {
  vi,
  en: en as unknown as typeof vi,
};

function resolvePath(obj: Record<string, unknown>, key: string): unknown {
  const parts = key.split('.');
  let cur: unknown = obj;
  for (const part of parts) {
    if (!cur || typeof cur !== 'object' || !(part in cur)) {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

export function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => {
    if (Object.prototype.hasOwnProperty.call(params, name)) {
      return String(params[name]);
    }
    return `{{${name}}}`;
  });
}

/**
 * Translates a key for an explicit AppLanguage.
 * Never silently falls back to Vietnamese under English mode.
 */
export function translate(
  lang: AppLanguage,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const dict = DICTIONARIES[lang] || DICTIONARIES.vi;
  const raw = resolvePath(dict as unknown as Record<string, unknown>, key);
  if (typeof raw !== 'string') {
    return `[missing:${lang}:${key}]`;
  }
  return interpolate(raw, params);
}

/**
 * Pluralized translation helper handling 0, 1, and 2+ explicitly.
 */
export function translatePlural(
  lang: AppLanguage,
  baseKey: 'common.wordCount' | 'common.turnCount' | 'common.dayCount' | 'common.cardCount',
  count: number,
  params?: Record<string, string | number>
): string {
  const bucket: 'zero' | 'one' | 'other' =
    count === 0 ? 'zero' : count === 1 ? 'one' : 'other';
  const fullKey = `${baseKey}.${bucket}` as TranslationKey;
  return translate(lang, fullKey, { count, ...params });
}

/**
 * Non-React helper reading the current AppLanguage from localeStore.
 */
export function t(
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  return translate(getRuntimeAppLanguage(), key, params);
}

export function tPlural(
  baseKey: 'common.wordCount' | 'common.turnCount' | 'common.dayCount' | 'common.cardCount',
  count: number,
  params?: Record<string, string | number>
): string {
  return translatePlural(getRuntimeAppLanguage(), baseKey, count, params);
}

/**
 * React hook subscribing to localeStore so components re-render immediately on language change.
 */
export function useTranslation() {
  const appLanguage = useRuntimeAppLanguage();
  return {
    appLanguage,
    t: (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(appLanguage, key, params),
    tPlural: (
      baseKey: 'common.wordCount' | 'common.turnCount' | 'common.dayCount' | 'common.cardCount',
      count: number,
      params?: Record<string, string | number>
    ) => translatePlural(appLanguage, baseKey, count, params),
  };
}
