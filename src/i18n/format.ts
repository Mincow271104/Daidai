import { AppLanguage } from './types';

export const APP_LOCALE_TAG: Record<AppLanguage, string> = {
  vi: 'vi-VN',
  en: 'en-US',
};

function isValidTimestamp(timestamp: unknown): timestamp is number {
  return typeof timestamp === 'number' && Number.isFinite(timestamp) && timestamp > 0;
}

export function formatTime(
  timestamp: number | null | undefined,
  lang: AppLanguage,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!isValidTimestamp(timestamp)) return '—';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString(APP_LOCALE_TAG[lang], {
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  });
}

export function formatDate(
  timestamp: number | null | undefined,
  lang: AppLanguage,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!isValidTimestamp(timestamp)) return '—';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(APP_LOCALE_TAG[lang], {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...options,
  });
}

export function formatDateTime(
  timestamp: number | null | undefined,
  lang: AppLanguage,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!isValidTimestamp(timestamp)) return '—';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(APP_LOCALE_TAG[lang], {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  });
}

/**
 * Formats session timestamps deterministically using explicit App Language tags.
 * Same local calendar day -> "Hôm nay HH:MM" / "Today HH:MM"; otherwise "DD/MM HH:MM" / "MM/DD HH:MM".
 */
export function formatRelativeSessionTime(
  timestamp: number | null | undefined,
  lang: AppLanguage,
  nowMs: number = Date.now()
): string {
  if (!isValidTimestamp(timestamp)) return '—';
  const date = new Date(timestamp);
  const now = new Date(nowMs);
  if (Number.isNaN(date.getTime()) || Number.isNaN(now.getTime())) return '—';

  const time = formatTime(timestamp, lang, { hour: '2-digit', minute: '2-digit' });
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return lang === 'en' ? `Today ${time}` : `Hôm nay ${time}`;
  }

  const dayMonth = date.toLocaleDateString(APP_LOCALE_TAG[lang], {
    day: '2-digit',
    month: '2-digit',
  });
  return `${dayMonth} ${time}`;
}
