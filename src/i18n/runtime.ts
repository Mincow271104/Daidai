import { AppLanguage, DEFAULT_APP_LANGUAGE } from './types';

let languageGetter: () => AppLanguage = () => DEFAULT_APP_LANGUAGE;
let languageHook: () => AppLanguage = () => languageGetter();

export function registerLocaleRuntime(
  getter: () => AppLanguage,
  hook: () => AppLanguage
): void {
  languageGetter = getter;
  languageHook = hook;
}

export function getRuntimeAppLanguage(): AppLanguage {
  return languageGetter();
}

export function useRuntimeAppLanguage(): AppLanguage {
  return languageHook();
}
