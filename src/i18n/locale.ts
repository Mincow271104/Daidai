import {
  AppLanguage,
  APP_LANGUAGE_SETTING_KEY,
  DEFAULT_APP_LANGUAGE,
  SUPPORTED_APP_LANGUAGES,
} from './types';

export { APP_LANGUAGE_SETTING_KEY, DEFAULT_APP_LANGUAGE, SUPPORTED_APP_LANGUAGES };
export type { AppLanguage, LocaleSetResult } from './types';

/**
 * Single authoritative runtime validator for persisted or imported App Language values.
 * Accepts only exact 'vi' or 'en'; never infers from OS locale or regional subtags.
 */
export function isSupportedAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && (value === 'vi' || value === 'en');
}

/**
 * Single authoritative resolver for App Language (Option D):
 * valid persisted 'vi' | 'en' -> that value; missing/invalid/malformed -> 'vi'.
 */
export function resolveAppLanguage(value: unknown): AppLanguage {
  return isSupportedAppLanguage(value) ? value : DEFAULT_APP_LANGUAGE;
}
