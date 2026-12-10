export type AppLanguage = 'vi' | 'en';

export const APP_LANGUAGE_SETTING_KEY = 'app_language';
export const DEFAULT_APP_LANGUAGE: AppLanguage = 'vi';
export const SUPPORTED_APP_LANGUAGES: readonly AppLanguage[] = ['vi', 'en'] as const;

export interface LocaleSetResult {
  ok: boolean;
  appLanguage: AppLanguage;
  persisted: boolean;
  error?: string;
}
