import { AppLanguage } from './types';

export const APP_LOCALE_TAG: Record<AppLanguage, string> = {
  vi: 'vi-VN',
  en: 'en-US',
};

function toValidDate(timestamp: unknown): Date | null {
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) {
    return null;
  }
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatTime(
  timestamp: number | null | undefined,
  lang: AppLanguage,
  options?: Intl.DateTimeFormatOptions
): string {
  const date = toValidDate(timestamp);
  if (!date) return '—';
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
  const date = toValidDate(timestamp);
  if (!date) return '—';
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
  const date = toValidDate(timestamp);
  if (!date) return '—';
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
 * Accepts Unix epoch 0 as a valid instant; rejects non-finite, null/undefined, or out-of-range values with '—'.
 * Same local calendar day -> "Hôm nay HH:MM" / "Today HH:MM"; otherwise "DD/MM HH:MM" / "MM/DD HH:MM".
 */
export function formatRelativeSessionTime(
  timestamp: number | null | undefined,
  lang: AppLanguage,
  nowMs: number = Date.now()
): string {
  const date = toValidDate(timestamp);
  const now = toValidDate(nowMs);
  if (!date || !now) return '—';

  const time = formatTime(date.getTime(), lang, { hour: '2-digit', minute: '2-digit' });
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
